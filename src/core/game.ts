export const PORT = { version: 1, mode: 'turn' as 'turn' | 'realtime', stepMs: 0 };

/**
 * One thing lying in the room. kind: what basket takes it. under: the numbers of the things lying on it; it can be taken once they are gone.
 * art, x, y, scale, angle: which picture, where its middle is on the 780 x 1688 screen, how big and how turned. The rules do not look at these.
 */
export interface Thing {
    kind: string;
    art: string;
    x: number;
    y: number;
    scale: number;
    angle: number;
    under: number[];
}

export interface Basket {
    kind: string;
    count: number;
}

/** room, name: which room picture, and what the room is called. things: drawn in this order, later ones on top. baskets: the queue. open: how many stand open at once. tray: its places. */
export interface Level {
    room: string;
    name: string;
    things: Thing[];
    baskets: Basket[];
    open: number;
    tray: number;
}

/** thing: its number in the level's list. That number never changes. */
export type Action = { type: 'take'; thing: number };

/** basket: its number in the queue. place: which of the open stands, from the left. slot: which place of the tray. */
export type GameEvent =
    | { type: 'refused' }
    | { type: 'binned'; thing: number; basket: number; place: number; from: 'room' | 'tray' }
    | { type: 'trayed'; thing: number; slot: number }
    | { type: 'freed'; things: number[] }
    | { type: 'basketDone'; basket: number; place: number }
    | { type: 'basketCame'; basket: number; place: number }
    | { type: 'won' }
    | { type: 'lost' };

export type Where = 'room' | 'tray' | 'basket';

export interface BasketState {
    kind: string;
    count: number;
    filled: number;
    state: 'waiting' | 'open' | 'done';
}

export interface Snapshot {
    status: 'playing' | 'won' | 'lost';
    /** Where each thing is, by its number. */
    where: Where[];
    /** Which things can be taken now, by their number. */
    free: boolean[];
    /** The things in the tray, oldest first. */
    tray: number[];
    traySlots: number;
    baskets: BasketState[];
    /** The basket at each open stand, -1 for an empty stand. */
    places: number[];
    /** The next basket of the queue to come; the length of the queue when none is left. */
    next: number;
}

export interface RulesGame {
    readonly status: 'playing' | 'won' | 'lost';
    actions(): Action[];
    input(action: Action): GameEvent[];
    step?(): GameEvent[];
    snapshot(): Snapshot;
}

export function createGame(level: Level, _seed: number): RulesGame {
    return new TidyGame(level);
}

class TidyGame implements RulesGame {
    status: 'playing' | 'won' | 'lost' = 'playing';
    private readonly kinds: string[];
    private readonly under: number[][];
    private readonly where: Where[];
    private readonly tray: number[] = [];
    private readonly traySlots: number;
    private readonly baskets: BasketState[];
    private readonly places: number[] = [];
    private next = 0;

    constructor(level: Level) {
        this.kinds = level.things.map((thing) => thing.kind);
        this.under = level.things.map((thing) => [...thing.under]);
        this.where = this.kinds.map(() => 'room');
        this.traySlots = level.tray;
        this.baskets = level.baskets.map((basket) => ({ kind: basket.kind, count: basket.count, filled: 0, state: 'waiting' }));
        this.mustFit();
        for (let place = 0; place < level.open; place++) this.places.push(this.bring());
    }

    actions(): Action[] {
        if (this.status !== 'playing') return [];
        const out: Action[] = [];
        for (let thing = 0; thing < this.kinds.length; thing++) {
            if (this.isFree(thing)) out.push({ type: 'take', thing });
        }
        return out;
    }

    input(action: Action): GameEvent[] {
        const thing = action?.type === 'take' ? action.thing : -1;
        if (this.status !== 'playing' || !this.isFree(thing)) return [{ type: 'refused' }];

        const events: GameEvent[] = [];
        const before = this.freeOnes();
        const place = this.placeFor(this.kinds[thing]);
        if (place >= 0) this.bin(thing, place, 'room', events);
        else {
            this.where[thing] = 'tray';
            this.tray.push(thing);
            events.push({ type: 'trayed', thing, slot: this.tray.length - 1 });
        }
        const freed = this.freeOnes().filter((one) => !before.includes(one));
        if (freed.length > 0) events.push({ type: 'freed', things: freed });
        this.settle(events);
        if (this.baskets.every((basket) => basket.state === 'done')) this.end('won', events);
        else if (this.tray.length >= this.traySlots) this.end('lost', events);
        return events;
    }

    snapshot(): Snapshot {
        return {
            status: this.status,
            where: [...this.where],
            free: this.kinds.map((_, thing) => this.isFree(thing)),
            tray: [...this.tray],
            traySlots: this.traySlots,
            baskets: this.baskets.map((basket) => ({ ...basket })),
            places: [...this.places],
            next: this.next
        };
    }

    /** In the room, and nothing that lies on it is still in the room. */
    private isFree(thing: number): boolean {
        return this.where[thing] === 'room' && !this.under[thing].some((other) => this.where[other] === 'room');
    }

    private freeOnes(): number[] {
        const out: number[] = [];
        for (let thing = 0; thing < this.kinds.length; thing++) if (this.isFree(thing)) out.push(thing);
        return out;
    }

    /** The open stand, furthest left, whose basket asks for this kind and has room. -1: none. */
    private placeFor(kind: string): number {
        return this.places.findIndex((basket) => basket >= 0 && this.baskets[basket].kind === kind && this.baskets[basket].filled < this.baskets[basket].count);
    }

    private bin(thing: number, place: number, from: 'room' | 'tray', events: GameEvent[]): void {
        const basket = this.places[place];
        this.where[thing] = 'basket';
        this.baskets[basket].filled++;
        events.push({ type: 'binned', thing, basket, place, from });
    }

    /** Full baskets leave, the next of the queue come, and what waited for them in the tray goes in. Until nothing changes. */
    private settle(events: GameEvent[]): void {
        let place = this.fullPlace();
        while (place >= 0) {
            const done = this.places[place];
            this.baskets[done].state = 'done';
            events.push({ type: 'basketDone', basket: done, place });
            this.places[place] = this.bring();
            const came = this.places[place];
            if (came >= 0) {
                events.push({ type: 'basketCame', basket: came, place });
                this.empty(place, events);
            }
            place = this.fullPlace();
        }
    }

    private fullPlace(): number {
        return this.places.findIndex((basket) => basket >= 0 && this.baskets[basket].filled === this.baskets[basket].count);
    }

    /** The next basket of the queue becomes open. -1: the queue is empty. */
    private bring(): number {
        if (this.next >= this.baskets.length) return -1;
        this.baskets[this.next].state = 'open';
        this.next++;
        return this.next - 1;
    }

    /** Things in the tray that the basket at this stand asks for go into it, oldest first. */
    private empty(place: number, events: GameEvent[]): void {
        const basket = this.baskets[this.places[place]];
        for (const thing of [...this.tray]) {
            if (basket.filled === basket.count) return;
            if (this.kinds[thing] !== basket.kind) continue;
            this.tray.splice(this.tray.indexOf(thing), 1);
            this.bin(thing, place, 'tray', events);
        }
    }

    private end(status: 'won' | 'lost', events: GameEvent[]): void {
        this.status = status;
        events.push({ type: status });
    }

    /** A level holds exactly what its baskets ask for, and a thing can only lie on things drawn before it. */
    private mustFit(): void {
        const left: Record<string, number> = {};
        for (const kind of this.kinds) left[kind] = (left[kind] ?? 0) + 1;
        for (const basket of this.baskets) left[basket.kind] = (left[basket.kind] ?? 0) - basket.count;
        const off = Object.keys(left).filter((kind) => left[kind] !== 0);
        if (off.length > 0) throw new Error(`the baskets do not ask for exactly the things in the room: ${off.map((kind) => `${kind} ${left[kind] > 0 ? '+' : ''}${left[kind]}`).join(', ')}`);
        this.under.forEach((above, thing) => {
            const wrong = above.find((other) => !(other > thing && other < this.kinds.length));
            if (wrong !== undefined) throw new Error(`thing ${thing} is said to lie under ${wrong}, which is not drawn after it`);
        });
    }
}
