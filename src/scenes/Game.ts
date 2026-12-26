import * as Phaser from 'phaser';
import { createGame, type Action, type RulesGame } from '../core/game';
import { ECONOMY } from '../economy';
import { LEVELS, LEVEL_SEED } from '../levels';
import { button } from '../view/button';
import { FONT, HEIGHT, MOTION, PALETTE, WIDTH } from '../view/look';
import { RoomView } from '../view/room';

export class Game extends Phaser.Scene {
    private index = 0;
    private rules!: RulesGame;
    private room!: RoomView;
    private busy = false;
    private played: Action[] = [];

    constructor() {
        super('Game');
    }

    init(data: { index?: number }): void {
        this.index = data.index ?? 0;
        this.busy = false;
        this.played = [];
    }

    create(): void {
        const level = LEVELS[this.index].level;
        this.rules = createGame(level, LEVEL_SEED);
        this.add.text(WIDTH / 2, 110, `Level ${this.index + 1}`, { fontFamily: FONT, fontSize: '56px', color: PALETTE.text }).setOrigin(0.5);
        button(this, 100, 110, 120, '<', () => this.scene.start('Levels'), PALETTE.panel);
        button(this, WIDTH - 100, 110, 120, '↻', () => this.replay(this.index), PALETTE.panel);
        this.room = new RoomView(this, level, this.rules.snapshot(), (thing) => void this.tap({ type: 'take', thing }));
    }

    private async tap(action: Action): Promise<void> {
        if (this.busy || this.rules.status !== 'playing') return;
        this.busy = true;
        const events = this.rules.input(action);
        if (events[0].type !== 'refused') this.played.push(action);
        await this.room.play(events, action.thing);
        this.busy = false;
        if (this.rules.status !== 'playing') this.time.delayedCall(MOTION.resultDelayMs, () => this.showResult());
    }

    private showResult(): void {
        const won = this.rules.status === 'won';
        if (won && import.meta.env.DEV) (window as unknown as { lastWin: unknown }).lastWin = { level: LEVELS[this.index].id, seed: LEVEL_SEED, play: this.played };
        this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x000000, 0.55).setInteractive().setDepth(10000);
        const panel = this.add.container(WIDTH / 2, HEIGHT / 2).setDepth(10001);
        panel.add(this.add.graphics().fillStyle(PALETTE.panel).fillRoundedRect(-300, -260, 600, 520, 48));
        panel.add(this.add.text(0, -160, won ? 'All tidy!' : 'The tray is full', { fontFamily: FONT, fontSize: '64px', color: PALETTE.text }).setOrigin(0.5));
        if (won) panel.add(this.add.text(0, -60, `+${ECONOMY.coinsPerWin} coins`, { fontFamily: FONT, fontSize: '44px', color: PALETTE.quiet }).setOrigin(0.5));
        const more = won && this.index + 1 < LEVELS.length;
        panel.add(button(this, 0, 60, 420, more ? 'Next level' : 'Play again', () => this.replay(more ? this.index + 1 : this.index)));
        panel.add(button(this, 0, 190, 420, 'Levels', () => this.scene.start('Levels'), PALETTE.slot));
        panel.setScale(0.7);
        this.tweens.add({ targets: panel, scale: 1, duration: 260, ease: 'Back.easeOut' });
    }

    private replay(index: number): void {
        this.scene.restart({ index });
    }
}
