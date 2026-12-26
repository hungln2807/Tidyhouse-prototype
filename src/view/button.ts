import * as Phaser from 'phaser';
import { INK_TEXT, PALETTE } from './look';
import { box, label } from './play';

/** A fat rounded button with a darker lower edge. It sinks a little while a finger is on it. */
export function button(scene: Phaser.Scene, x: number, y: number, width: number, height: number, text: string, onTap: () => void, fill: number = PALETTE.teal, edge: number = PALETTE.tealDark): Phaser.GameObjects.Container {
    const face = scene.add.graphics();
    box(face, 0, 8, width, height, height * 0.36, edge, edge, 0);
    box(face, 0, 0, width, height, height * 0.36, fill, edge, 4);
    const words = label(scene, 0, -2, text, Math.round(height * 0.46), PALETTE.white, { stroke: INK_TEXT, strokeThickness: 6 });
    const touch = scene.add.zone(0, 0, width, height + 16).setInteractive();
    const all = scene.add.container(x, y, [face, words, touch]);
    touch.on('pointerdown', () => all.setScale(0.95));
    touch.on('pointerout', () => all.setScale(1));
    touch.on('pointerup', () => {
        all.setScale(1);
        onTap();
    });
    return all;
}

/** A five-pointed star around its own middle. */
export function star(target: Phaser.GameObjects.Graphics, x: number, y: number, size: number, fill: number, edge: number): Phaser.GameObjects.Graphics {
    const points: Phaser.Math.Vector2[] = [];
    for (let i = 0; i < 10; i++) {
        const reach = i % 2 === 0 ? size : size * 0.48;
        const turn = -Math.PI / 2 + (i * Math.PI) / 5;
        points.push(new Phaser.Math.Vector2(x + Math.cos(turn) * reach, y + Math.sin(turn) * reach));
    }
    target.fillStyle(fill).fillPoints(points, true);
    target.lineStyle(5, edge).strokePoints(points, true, true);
    return target;
}
