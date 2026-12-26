import * as Phaser from 'phaser';
import { LEVELS } from '../levels';
import { button } from '../view/button';
import { FONT, HEIGHT, PALETTE, WIDTH } from '../view/look';

const COLUMNS = 4;

export class Levels extends Phaser.Scene {
    constructor() {
        super('Levels');
    }

    create(): void {
        this.add.text(WIDTH / 2, 220, 'Tidy House', { fontFamily: FONT, fontSize: '72px', color: PALETTE.text }).setOrigin(0.5);
        LEVELS.forEach((_, index) => {
            const x = WIDTH / 2 + ((index % COLUMNS) - (COLUMNS - 1) / 2) * 175;
            const y = 420 + Math.floor(index / COLUMNS) * 150;
            button(this, x, y, 150, String(index + 1), () => this.scene.start('Game', { index }));
        });
        this.add.text(WIDTH - 24, HEIGHT - 30, __APP_VERSION__, { fontFamily: FONT, fontSize: '22px', color: PALETTE.quiet }).setOrigin(1, 0.5);
    }
}
