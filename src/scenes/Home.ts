import * as Phaser from 'phaser';
import { LEVELS } from '../levels';
import { levelsDone } from '../progress';
import { button, star } from '../view/button';
import { HEIGHT, INK, INK_TEXT, PALETTE, WIDTH } from '../view/look';
import { box, label } from '../view/play';

/** The first screen: the name of the game, Play, and which level is next. */
export class Home extends Phaser.Scene {
    constructor() {
        super('Home');
    }

    create(): void {
        const back = this.add.graphics();
        back.fillStyle(PALETTE.home).fillRect(0, 0, WIDTH, HEIGHT);
        for (let i = 0; i < 14; i++) star(back, 60 + ((i * 197) % 680), 140 + ((i * 331) % 1400), 16 + (i % 3) * 6, 0xf7cc74, 0xf7cc74);

        const next = Math.min(levelsDone(), LEVELS.length - 1);

        const lives = this.add.graphics();
        box(lives, 150, 70, 190, 56, 28, 0xe2a94a, INK, 0);
        lives.fillStyle(PALETTE.danger).fillCircle(78, 64, 17).fillCircle(102, 64, 17).fillTriangle(62, 72, 118, 72, 90, 100);
        label(this, 90, 72, '5', 26, PALETTE.white);
        label(this, 176, 70, 'Full', 28, PALETTE.white);

        const title = this.add.container(WIDTH / 2, 520).setAngle(-4);
        const words = { stroke: '#ffffff', strokeThickness: 22, shadow: { offsetX: 0, offsetY: 10, color: INK_TEXT, fill: false, stroke: true, blur: 0 } };
        title.add(label(this, -40, -80, 'Tidy', 170, '#5fd0b5', words));
        title.add(label(this, 30, 80, 'House', 170, '#5fd0b5', words));
        const badge = this.add.graphics();
        star(badge, -250, 70, 44, PALETTE.gold, INK);
        title.add(badge);
        title.add(label(this, 290, -70, '2', 120, '#f6a243', words));
        this.tweens.add({ targets: title, scale: 1.03, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

        button(this, WIDTH / 2, 1180, 340, 130, 'Play', () => this.scene.start('Game', { index: next }));
        label(this, WIDTH / 2, 1290, `Level ${next + 1}`, 40, PALETTE.white, { stroke: INK_TEXT, strokeThickness: 6 });
        label(this, WIDTH - 24, HEIGHT - 30, __APP_VERSION__, 22, '#b98a35').setOrigin(1, 0.5);
    }
}
