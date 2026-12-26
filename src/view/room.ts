import * as Phaser from 'phaser';
import type { GameEvent, Level, Snapshot } from '../core/game';
import { TUNING } from '../core/tuning';
import { BASKETS, FONT, KINDS, MOTION, PALETTE, PICTURE_FONT, ROOM, TRAY, WIDTH } from './look';

const THING = ROOM.step * TUNING.thingSteps;
const FLYING = 9000;
const NEXT_SHOWN = 5;

interface Stand {
    all: Phaser.GameObjects.Container;
    count: Phaser.GameObjects.Text;
    basket: number;
    filled: number;
}

/** Shows the room, the baskets and the tray, and plays the events of the rules one after the other. It never decides anything. */
export class RoomView {
    private readonly things: Phaser.GameObjects.Container[] = [];
    private readonly shades: Phaser.GameObjects.Graphics[] = [];
    private readonly inRoom: boolean[];
    private readonly stands: (Stand | undefined)[] = [];
    private readonly slots: Phaser.GameObjects.Graphics[] = [];
    private readonly tray: number[] = [];
    private readonly next: Phaser.GameObjects.Container;
    private coming: number;

    constructor(private readonly scene: Phaser.Scene, private readonly level: Level, start: Snapshot, onTap: (thing: number) => void) {
        const width = ROOM.step * ROOM.columns;
        const height = ROOM.step * ROOM.rows;
        scene.add.graphics().fillStyle(PALETTE.boardEdge).fillRoundedRect(ROOM.x - 20, ROOM.y - 20, width + 40, height + 40, 40)
            .fillStyle(PALETTE.board).fillRoundedRect(ROOM.x - 8, ROOM.y - 8, width + 16, height + 16, 30);

        this.inRoom = start.where.map((where) => where === 'room');
        level.things.forEach((thing, i) => {
            const at = this.spot(i);
            const all = scene.add.container(at.x, at.y).setDepth(thing.z * 100 + thing.y);
            const shade = scene.add.graphics().fillStyle(0x1a1430, 0.5).fillRoundedRect(-THING / 2 + 3, -THING / 2 + 3, THING - 6, THING - 6, 24);
            all.add([this.tile(thing.kind, THING - 6), shade]);
            shade.setVisible(!start.free[i]);
            this.things[i] = all;
            this.shades[i] = shade;
        });

        const touch = scene.add.zone(ROOM.x + width / 2, ROOM.y + height / 2, width, height).setInteractive();
        touch.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            const hit = this.thingAt(pointer.worldX, pointer.worldY);
            if (hit >= 0) onTap(hit);
        });

        start.places.forEach((basket, place) => {
            if (basket >= 0) this.stands[place] = this.stand(basket, place, start.baskets[basket].filled);
        });
        this.coming = start.next;
        this.next = scene.add.container(WIDTH / 2, BASKETS.nextY);
        this.showNext();

        const trayWidth = start.traySlots * TRAY.slot + (start.traySlots - 1) * TRAY.gap;
        scene.add.text(WIDTH / 2, TRAY.y - TRAY.slot / 2 - 34, 'Tray', { fontFamily: FONT, fontSize: '30px', color: PALETTE.quiet }).setOrigin(0.5);
        for (let slot = 0; slot < start.traySlots; slot++) {
            const x = WIDTH / 2 - trayWidth / 2 + TRAY.slot / 2 + slot * (TRAY.slot + TRAY.gap);
            this.slots[slot] = scene.add.graphics({ x, y: TRAY.y });
        }
        this.paintSlots();
    }

    async play(events: GameEvent[], tapped: number): Promise<void> {
        for (const event of events) {
            if (event.type === 'refused') await this.shake(tapped);
            else if (event.type === 'binned') await this.bin(event.thing, event.place, event.from);
            else if (event.type === 'trayed') await this.toTray(event.thing, event.slot);
            else if (event.type === 'freed') for (const thing of event.things) this.shades[thing].setVisible(false);
            else if (event.type === 'basketDone') await this.leave(event.place);
            else if (event.type === 'basketCame') await this.come(event.basket, event.place);
        }
    }

    /** The middle of a thing on the floor, in pixels. */
    private spot(thing: number): { x: number; y: number } {
        const { x, y } = this.level.things[thing];
        return { x: ROOM.x + x * ROOM.step + THING / 2, y: ROOM.y + y * ROOM.step + THING / 2 };
    }

    /** The topmost thing still in the room under this point. -1: none. */
    private thingAt(x: number, y: number): number {
        let found = -1;
        this.level.things.forEach((thing, i) => {
            const at = this.spot(i);
            const inside = this.inRoom[i] && Math.abs(x - at.x) < THING / 2 && Math.abs(y - at.y) < THING / 2;
            if (inside && (found < 0 || thing.z > this.level.things[found].z)) found = i;
        });
        return found;
    }

    private tile(kind: string, side: number): Phaser.GameObjects.Container {
        const look = KINDS[kind];
        const face = this.scene.add.graphics();
        face.fillStyle(0x000000, 0.25).fillRoundedRect(-side / 2, -side / 2 + 6, side, side, side * 0.22);
        face.fillStyle(look.colour).fillRoundedRect(-side / 2, -side / 2, side, side, side * 0.22);
        face.fillStyle(0xffffff, 0.55).fillRoundedRect(-side / 2 + 8, -side / 2 + 8, side - 16, side - 16, side * 0.16);
        const picture = this.scene.add.text(0, 2, look.picture, { fontFamily: PICTURE_FONT, fontSize: `${Math.round(side * 0.58)}px`, padding: { top: 10, bottom: 6 } }).setOrigin(0.5);
        return this.scene.add.container(0, 0, [face, picture]);
    }

    private standSpot(place: number): { x: number; y: number } {
        const places = this.level.open;
        return { x: WIDTH / 2 + (place - (places - 1) / 2) * (BASKETS.width + BASKETS.gap), y: BASKETS.y };
    }

    private stand(basket: number, place: number, filled: number): Stand {
        const { kind, count } = this.level.baskets[basket];
        const { x, y } = this.standSpot(place);
        const back = this.scene.add.graphics();
        back.fillStyle(0x000000, 0.25).fillRoundedRect(-BASKETS.width / 2, -BASKETS.height / 2 + 8, BASKETS.width, BASKETS.height, 44);
        back.fillStyle(KINDS[kind].colour).fillRoundedRect(-BASKETS.width / 2, -BASKETS.height / 2, BASKETS.width, BASKETS.height, 44);
        back.fillStyle(PALETTE.panel, 0.92).fillRoundedRect(-BASKETS.width / 2 + 10, -BASKETS.height / 2 + 10, BASKETS.width - 20, BASKETS.height - 20, 36);
        const picture = this.tile(kind, 120).setPosition(-70, 0);
        const text = this.scene.add.text(70, 0, `${filled}/${count}`, { fontFamily: FONT, fontSize: '60px', color: PALETTE.text }).setOrigin(0.5);
        const all = this.scene.add.container(x, y, [back, picture, text]).setDepth(10);
        return { all, count: text, basket, filled };
    }

    private showNext(): void {
        this.next.removeAll(true);
        const waiting = this.level.baskets.slice(this.coming, this.coming + NEXT_SHOWN);
        if (waiting.length === 0) return;
        const step = 96;
        const left = -((waiting.length - 1) * step) / 2 + 50;
        this.next.add(this.scene.add.text(left - 70, 0, 'Next', { fontFamily: FONT, fontSize: '30px', color: PALETTE.quiet }).setOrigin(1, 0.5));
        waiting.forEach((basket, i) => this.next.add(this.tile(basket.kind, 72).setPosition(left + i * step, 0)));
        const more = this.level.baskets.length - this.coming - waiting.length;
        if (more > 0) this.next.add(this.scene.add.text(left + waiting.length * step - 20, 0, `+${more}`, { fontFamily: FONT, fontSize: '30px', color: PALETTE.quiet }).setOrigin(0, 0.5));
    }

    private paintSlots(): void {
        const tight = this.tray.length >= this.slots.length - 1;
        for (const slot of this.slots) {
            slot.clear().fillStyle(PALETTE.slot).fillRoundedRect(-TRAY.slot / 2, -TRAY.slot / 2, TRAY.slot, TRAY.slot, 26);
            slot.lineStyle(5, tight ? PALETTE.danger : PALETTE.panel).strokeRoundedRect(-TRAY.slot / 2, -TRAY.slot / 2, TRAY.slot, TRAY.slot, 26);
        }
    }

    private async bin(thing: number, place: number, from: 'room' | 'tray'): Promise<void> {
        const stand = this.stands[place]!;
        const all = this.things[thing].setDepth(FLYING);
        this.inRoom[thing] = false;
        if (from === 'tray') this.tray.splice(this.tray.indexOf(thing), 1);
        await this.tween({ targets: all, x: stand.all.x - 70, y: stand.all.y, scale: 0.5, duration: MOTION.flyMs, ease: 'Cubic.easeIn' });
        all.destroy();
        stand.filled++;
        stand.count.setText(`${stand.filled}/${this.level.baskets[stand.basket].count}`);
        void this.tween({ targets: stand.all, scale: 1.06, duration: 70, yoyo: true });
        if (from === 'tray') this.settleTray();
    }

    private async toTray(thing: number, slot: number): Promise<void> {
        this.inRoom[thing] = false;
        this.tray.push(thing);
        this.paintSlots();
        const all = this.things[thing].setDepth(FLYING);
        await this.tween({ targets: all, x: this.slots[slot].x, y: this.slots[slot].y, scale: (TRAY.slot - 14) / THING, duration: MOTION.trayMs, ease: 'Cubic.easeOut' });
        all.setDepth(20);
    }

    /** What stays in the tray closes up to the left. */
    private settleTray(): void {
        this.paintSlots();
        this.tray.forEach((thing, slot) => void this.tween({ targets: this.things[thing], x: this.slots[slot].x, duration: MOTION.trayMs }));
    }

    private async leave(place: number): Promise<void> {
        const stand = this.stands[place]!;
        this.stands[place] = undefined;
        stand.count.setText('✓');
        await this.tween({ targets: stand.all, y: stand.all.y - 60, alpha: 0, scale: 1.1, duration: MOTION.basketMs, ease: 'Cubic.easeIn' });
        stand.all.destroy();
    }

    private async come(basket: number, place: number): Promise<void> {
        const stand = (this.stands[place] = this.stand(basket, place, 0));
        this.coming = Math.max(this.coming, basket + 1);
        this.showNext();
        stand.all.setScale(0.6).setAlpha(0);
        await this.tween({ targets: stand.all, scale: 1, alpha: 1, duration: MOTION.basketMs, ease: 'Back.easeOut' });
    }

    private async shake(thing: number): Promise<void> {
        const all = this.things[thing];
        if (!all?.active) return;
        await this.tween({ targets: all, x: all.x + 8, duration: MOTION.refuseMs, yoyo: true, repeat: 1 });
    }

    private tween(config: Phaser.Types.Tweens.TweenBuilderConfig): Promise<void> {
        return new Promise((done) => this.scene.tweens.add({ ...config, onComplete: () => done() }));
    }
}
