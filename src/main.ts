import * as Phaser from 'phaser';
import { Game } from './scenes/Game';
import { Levels } from './scenes/Levels';
import { HEIGHT, PALETTE, WIDTH } from './view/look';

// Portrait phone: 390x844 points rendered at 2x for crisp text.
const game = new Phaser.Game({
    type: Phaser.AUTO,
    title: 'Tidy House',
    backgroundColor: PALETTE.background,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, parent: 'game-container', width: WIDTH, height: HEIGHT },
    scene: [Levels, Game]
});

// ?level=2 opens that level at once: for screenshots and for sending somebody straight to a level.
const wanted = Number(new URLSearchParams(location.search).get('level'));
if (wanted > 0) game.events.once(Phaser.Core.Events.READY, () => game.scene.stop('Levels').start('Game', { index: wanted - 1 }));

if (import.meta.env.DEV) (window as unknown as { game: Phaser.Game }).game = game;
