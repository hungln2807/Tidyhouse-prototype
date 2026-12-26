import * as Phaser from 'phaser';
import { createGame, type Action, type RulesGame } from '../core/game';
import { LEVELS, LEVEL_SEED } from '../levels';
import { finished, levelsDone } from '../progress';
import { button, star } from '../view/button';
import { DEPTH, HEIGHT, INK, INK_TEXT, MOTION, PALETTE, WIDTH } from '../view/look';
import { PlayView, box, label } from '../view/play';
import { SOUND } from '../view/sound';

const GUIDED_TAPS = 2;
const CONFETTI = [0xf0655a, 0x5fd0b5, 0xffc93c, 0x7fb2ff, 0xf6a243, 0xb57bff];

export class Game extends Phaser.Scene {
    private index = 0;
    private rules!: RulesGame;
    private view!: PlayView;
    private played: Action[] = [];
    private startedAt = 0;
    /** How many of the first taps are still shown to the player. */
    private guideLeft = 0;

    constructor() {
        super('Game');
    }

    init(data: { index?: number }): void {
        this.index = Phaser.Math.Clamp(data.index ?? 0, 0, LEVELS.length - 1);
        this.played = [];
        this.startedAt = 0;
    }

    preload(): void {
        const level = LEVELS[this.index].level;
        if (!this.textures.exists(`room-${level.room}`)) this.load.image(`room-${level.room}`, `assets/rooms/${level.room}.jpg`);
        for (const art of new Set(level.things.map((thing) => thing.art))) {
            if (!this.textures.exists(art)) this.load.image(art, `assets/things/${art}.png`);
        }
    }

    create(): void {
        const level = LEVELS[this.index].level;
        this.rules = createGame(level, LEVEL_SEED);
        this.view = new PlayView(this, level, this.rules.snapshot(), (thing) => this.tap(thing), () => this.scene.start('Home'));
        const first = this.index === 0 && (levelsDone() === 0 || new URLSearchParams(location.search).has('guide'));
        this.guideLeft = first ? GUIDED_TAPS : 0;
        if (first) this.time.delayedCall(500, () => this.showGuide());
    }

    /** Points at a thing an open basket asks for. When the guided taps are used up, or there is no such thing, the player goes on alone. */
    private showGuide(): void {
        const state = this.rules.snapshot();
        const kinds = state.places.map((basket) => (basket >= 0 ? state.baskets[basket].kind : ''));
        const level = LEVELS[this.index].level;
        const thing = this.guideLeft > 0 ? level.things.findIndex((one, i) => state.free[i] && kinds.includes(one.kind)) : -1;
        if (thing < 0) {
            this.guideLeft = 0;
            this.view.guide(null, 0, true);
        } else this.view.guide(thing, kinds.indexOf(level.things[thing].kind));
    }

    /** A move takes effect at once; the pictures follow. So fast fingers are never held back. */
    private tap(thing: number): void {
        if (this.rules.status !== 'playing') return;
        const action: Action = { type: 'take', thing };
        const events = this.rules.input(action);
        if (events[0].type !== 'refused') {
            this.played.push(action);
            if (!this.startedAt) this.startedAt = this.time.now;
        }
        const caughtUp = this.view.play(events, thing);
        if (this.guideLeft > 0 && events[0].type !== 'refused') {
            this.guideLeft--;
            this.view.guide(null);
            this.time.delayedCall(caughtUp + 120, () => this.showGuide());
        }
        if (this.rules.status === 'playing') return;
        const spent = this.time.now - this.startedAt;
        this.time.delayedCall(caughtUp + MOTION.resultDelayMs, () => this.showResult(spent));
    }

    private showResult(spentMs: number): void {
        const won = this.rules.status === 'won';
        if (won) finished(this.index);
        if (won && import.meta.env.DEV) (window as unknown as { lastWin: unknown }).lastWin = { level: LEVELS[this.index].id, seed: LEVEL_SEED, play: this.played };
        this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x000000, 0.6).setInteractive().setDepth(DEPTH.panel);
        const panel = this.add.container(WIDTH / 2, 860).setDepth(DEPTH.panel + 1);
        panel.add(box(this.add.graphics(), 0, 0, 600, 1010, 44, PALETTE.cream, INK, 5));
        panel.add(box(this.add.graphics(), 0, -440, 520, 124, 40, won ? PALETTE.orange : PALETTE.danger, INK, 5));
        panel.add(label(this, 0, -444, won ? 'All Sorted!' : 'Out of Space!', 70, PALETTE.white, { stroke: INK_TEXT, strokeThickness: 10 }));

        if (won) this.polaroid(panel);
        else panel.add(label(this, 0, -150, 'The tray is full.\nTake the things\nthe baskets ask for first.', 40, INK_TEXT, { align: 'center', lineSpacing: 10 }));

        panel.add(label(this, 0, 128, 'Time Spent', 34, '#a08468'));
        panel.add(box(this.add.graphics(), 0, 192, 210, 66, 22, 0xf3e6cf, 0xd9c7a6, 3));
        const seconds = Math.round(spentMs / 1000);
        panel.add(label(this, 0, 192, `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`, 40, INK_TEXT));

        [-130, 0, 130].forEach((x, i) => {
            panel.add(star(this.add.graphics(), x, 300, 54, PALETTE.greyStar, 0xbfb6a6));
            if (!won) return;
            const gold = star(this.add.graphics({ x, y: 300 }), 0, 0, 54, PALETTE.gold, 0xc98a1e).setScale(0);
            panel.add(gold);
            this.tweens.add({ targets: gold, scale: 1, delay: 450 + i * 260, duration: 260, ease: 'Back.easeOut', onStart: () => SOUND.land() });
        });

        const more = won && this.index + 1 < LEVELS.length;
        const go = won ? (more ? () => this.scene.restart({ index: this.index + 1 }) : () => this.scene.start('Home')) : () => this.scene.restart({ index: this.index });
        panel.add(button(this, 0, 420, 380, 120, won ? 'Continue' : 'Try again', go));

        panel.setScale(0.7);
        this.tweens.add({ targets: panel, scale: 1, duration: 280, ease: 'Back.easeOut' });
        if (won) {
            this.confetti();
            SOUND.won();
        } else SOUND.lost();
    }

    /** A photo of the room as it is now: tidy. */
    private polaroid(panel: Phaser.GameObjects.Container): void {
        const level = LEVELS[this.index].level;
        const photo = this.add.container(0, -150).setAngle(-3);
        photo.add(box(this.add.graphics(), 0, 10, 400, 410, 8, 0xffffff, 0xd9ccae, 4));
        const shrink = 360 / WIDTH;
        const top = 760;
        const tall = 715;
        const picture = this.add.image(-180, -175 - top * shrink, `room-${level.room}`).setOrigin(0).setScale(shrink).setCrop(0, top, WIDTH, tall);
        photo.add(picture);
        panel.add(photo);
    }

    private confetti(): void {
        for (let i = 0; i < 70; i++) {
            const piece = this.add.rectangle(Phaser.Math.Between(0, WIDTH), Phaser.Math.Between(-500, -20), Phaser.Math.Between(10, 20), Phaser.Math.Between(16, 30), CONFETTI[i % CONFETTI.length]).setDepth(DEPTH.panel + 2).setAngle(Phaser.Math.Between(0, 360));
            this.tweens.add({ targets: piece, y: HEIGHT + 60, x: piece.x + Phaser.Math.Between(-120, 120), angle: piece.angle + Phaser.Math.Between(360, 900), duration: Phaser.Math.Between(1700, 3200), delay: Phaser.Math.Between(0, 500), onComplete: () => piece.destroy() });
        }
    }
}
