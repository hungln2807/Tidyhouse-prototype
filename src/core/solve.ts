import { createGame, type Action, type Level, type RulesGame } from './game';
import { TUNING } from './tuning';

/** The moves of a win, or null when there is none within the solver's patience. `npm run port:check` plays them to be sure. */
export function solve(level: Level, seed: number): Action[] | null {
    const seen = new Set<string>();
    const path: Action[] = [];
    const at = (): RulesGame => {
        const game = createGame(level, seed);
        for (const action of path) game.input(action);
        return game;
    };
    const search = (): boolean => {
        const game = at();
        if (game.status === 'won') return true;
        if (game.status === 'lost' || seen.size >= TUNING.solverPositions) return false;
        const state = game.snapshot();
        const key = JSON.stringify([state.where, state.tray]);
        if (seen.has(key)) return false;
        seen.add(key);
        const wanted = state.places.filter((basket) => basket >= 0).map((basket) => state.baskets[basket].kind);
        const soon = (kind: string) => {
            const turn = state.baskets.findIndex((basket) => basket.state !== 'done' && basket.kind === kind);
            return turn < 0 ? state.baskets.length : turn;
        };
        const kindOf = (action: Action) => level.things[action.thing].kind;
        const first = game.actions().filter((action) => wanted.includes(kindOf(action)));
        const later = game.actions().filter((action) => !wanted.includes(kindOf(action)));
        later.sort((a, b) => soon(kindOf(a)) - soon(kindOf(b)) || a.thing - b.thing);
        for (const action of [...first, ...later]) {
            path.push(action);
            if (search()) return true;
            path.pop();
        }
        return false;
    };
    return search() ? [...path] : null;
}
