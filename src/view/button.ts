import * as Phaser from 'phaser';
import { FONT, PALETTE } from './look';

export function button(scene: Phaser.Scene, x: number, y: number, width: number, label: string, onTap: () => void, fill: number = PALETTE.accent): Phaser.GameObjects.Container {
    const height = 120;
    const face = scene.add.graphics().fillStyle(fill).fillRoundedRect(-width / 2, -height / 2, width, height, 40);
    const text = scene.add.text(0, 0, label, { fontFamily: FONT, fontSize: '48px', color: PALETTE.text }).setOrigin(0.5);
    const touch = scene.add.zone(0, 0, width, height).setInteractive();
    const all = scene.add.container(x, y, [face, text, touch]);
    touch.on('pointerdown', () => all.setScale(0.94));
    touch.on('pointerout', () => all.setScale(1));
    touch.on('pointerup', () => {
        all.setScale(1);
        onTap();
    });
    return all;
}
