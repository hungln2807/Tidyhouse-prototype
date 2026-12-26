import * as Phaser from 'phaser';
import type { GameEvent, Level, Snapshot } from '../core/game';
import { DEPTH, FONT, HEIGHT, HUD, INK, INK_TEXT, MOTION, PALETTE, WIDTH, kindName } from './look';
import { SOUND } from './sound';

interface Stand {
    all: Phaser.GameObjects.Container;
    count: Phaser.GameObjects.Text;
    filled: number;
    total: number;
}

/** A finger is wider than a pixel: when the touch itself hits nothing, these points around it are tried. */
/** A finger that moved further than this is dragging, not tapping. How far the room can be zoomed in. */
const LOOK_DRAG = 14;
const LOOK_ZOOM = 2.6;
const NEAR = [[0, -14], [14, 0], [0, 14], [-14, 0], [10, -10], [10, 10], [-10, 10], [-10, -10]];

export function label(scene: Phaser.Scene, x: number, y: number, text: string, size: number, colour: string, more: Phaser.Types.GameObjects.Text.TextStyle = {}): Phaser.GameObjects.Text {
    return scene.add.text(x, y, text, { fontFamily: FONT, fontSize: `${size}px`, fontStyle: '600', color: colour, resolution: 2, ...more }).setOrigin(0.5);
}

/** A filled box with rounded corners and a drawn edge, around its own middle. */
export function box(target: Phaser.GameObjects.Graphics, x: number, y: number, width: number, height: number, round: number, fill: number, edge: number = INK, line = 4): Phaser.GameObjects.Graphics {
    target.fillStyle(fill).fillRoundedRect(x - width / 2, y - height / 2, width, height, round);
    if (line > 0) target.lineStyle(line, edge).strokeRoundedRect(x - width / 2, y - height / 2, width, height, round);
    return target;
}

/** The little film camera that marks what an advert would unlock. */
function camera(target: Phaser.GameObjects.Graphics, x: number, y: number, size: number, colour: number): void {
    target.fillStyle(colour).fillRoundedRect(x - size * 0.5, y - size * 0.32, size * 0.66, size * 0.64, size * 0.12);
    target.fillTriangle(x + size * 0.2, y, x + size * 0.5, y - size * 0.28, x + size * 0.5, y + size * 0.28);
}

/** Shows the room, the baskets and the tray, and plays what the rules say happened. It never decides anything. */
export class PlayView {
    private readonly sprites: Phaser.GameObjects.Image[] = [];
    private readonly inRoom: boolean[];
    private readonly stands = new Map<number, Stand>();
    private readonly placeReady: number[];
    private readonly slotXs: number[] = [];
    private readonly tray: number[] = [];
    private bubble?: Phaser.GameObjects.Container;
    /** The room and what lies in it. Zooming and dragging move this, never the head of the screen. */
    private readonly world: Phaser.GameObjects.Container;
    /** A finger that went down in the room: where, and whether it has turned into a drag or a pinch since. */
    private finger?: { x: number; y: number; moved: boolean };
    private pinch?: { apart: number; zoom: number };
    /** While the first taps are guided: the one thing that may be taken. */
    private guided: number | null = null;
    private guideParts: Phaser.GameObjects.GameObject[] = [];

    constructor(private readonly scene: Phaser.Scene, private readonly level: Level, start: Snapshot, onTap: (thing: number) => void, onGear: () => void) {
        this.world = scene.add.container(0, 0).setDepth(DEPTH.room);
        this.world.add(scene.add.image(0, 0, `room-${level.room}`).setOrigin(0));
        this.inRoom = start.where.map((where) => where === 'room');
        level.things.forEach((thing, i) => {
            this.sprites[i] = scene.add.image(thing.x, thing.y, thing.art).setScale(thing.scale).setAngle(thing.angle);
            this.world.add(this.sprites[i]);
        });
        this.touches(onTap);

        this.head(onGear);
        this.placeReady = start.places.map(() => 0);
        start.places.forEach((basket, place) => {
            if (basket >= 0) this.makeStand(basket, place, start.baskets[basket].filled);
        });
        if (level.open < HUD.crateXs.length) this.adStand(level.open);
        this.trayBar(start.traySlots);
    }

    /** Plays the events of one move. Moves do not wait for each other. Returns after how many milliseconds the screen has caught up. */
    play(events: GameEvent[], tapped: number): number {
        const now = this.scene.time.now;
        let at = 0;
        let landed = 0;
        for (const event of events) {
            if (event.type === 'refused') this.blocked(tapped);
            else if (event.type === 'trayed') {
                this.inRoom[event.thing] = false;
                this.tray.push(event.thing);
                this.checkMark(event.thing);
                this.later(MOTION.checkMs, () => this.flyToTray(event.thing));
                landed = Math.max(landed, MOTION.checkMs + MOTION.trayMs);
            } else if (event.type === 'binned') {
                const ready = Math.max(0, this.placeReady[event.place] - now);
                if (event.from === 'room') {
                    this.inRoom[event.thing] = false;
                    this.checkMark(event.thing);
                    const land = Math.max(at + MOTION.checkMs + MOTION.flyMs, ready + MOTION.flyMs / 2);
                    this.later(land - MOTION.flyMs, () => this.flyToStand(event.thing, event.basket, event.place, MOTION.flyMs));
                    landed = Math.max(landed, land);
                } else {
                    this.tray.splice(this.tray.indexOf(event.thing), 1);
                    const start = Math.max(at, ready);
                    this.later(start, () => {
                        this.flyToStand(event.thing, event.basket, event.place, MOTION.trayMs);
                        this.settleTray();
                    });
                    at = start + MOTION.fromTrayGapMs;
                    landed = Math.max(landed, start + MOTION.trayMs);
                }
            } else if (event.type === 'basketDone') {
                at = Math.max(at, landed) + MOTION.donePauseMs;
                this.later(at, () => this.leave(event.basket, event.place));
                at += MOTION.crateOutMs;
                this.placeReady[event.place] = now + at;
            } else if (event.type === 'basketCame') {
                this.later(at, () => this.come(event.basket, event.place));
                at += MOTION.crateInMs;
                this.placeReady[event.place] = now + at;
            }
        }
        return Math.max(at, landed);
    }

    private later(ms: number, run: () => void): void {
        if (ms <= 0) run();
        else this.scene.time.delayedCall(ms, run);
    }

    // ---- the room

    /** The topmost thing still in the room whose picture is under this point. -1: none. */
    private thingAt(screenX: number, screenY: number): number {
        const x = (screenX - this.world.x) / this.world.scale;
        const y = (screenY - this.world.y) / this.world.scale;
        for (const [dx, dy] of [[0, 0], ...NEAR]) {
            for (let thing = this.sprites.length - 1; thing >= 0; thing--) {
                if (this.inRoom[thing] && this.covers(thing, x + dx, y + dy)) return thing;
            }
        }
        return -1;
    }

    /** Is this point on a drawn part of the thing's picture? The empty corners of a picture do not count. */
    private covers(thing: number, x: number, y: number): boolean {
        const { x: middleX, y: middleY, scale, angle, art } = this.level.things[thing];
        const turn = Phaser.Math.DegToRad(angle);
        const dx = x - middleX;
        const dy = y - middleY;
        const picture = this.sprites[thing];
        const px = (dx * Math.cos(turn) + dy * Math.sin(turn)) / scale + picture.width / 2;
        const py = (-dx * Math.sin(turn) + dy * Math.cos(turn)) / scale + picture.height / 2;
        if (px < 0 || py < 0 || px >= picture.width || py >= picture.height) return false;
        const alpha = this.scene.textures.getPixelAlpha(Math.floor(px), Math.floor(py), art);
        return alpha === null || alpha > 40;
    }

    private checkMark(thing: number): void {
        const picture = this.sprites[thing];
        const mark = this.check(picture.x, picture.y, 1);
        this.world.add(mark);
        mark.setScale(0.3);
        this.scene.tweens.add({ targets: mark, scale: 1, duration: 110, ease: 'Back.easeOut' });
        this.scene.tweens.add({ targets: mark, alpha: 0, delay: 300, duration: 160, onComplete: () => mark.destroy() });
        SOUND.take();
    }

    private check(x: number, y: number, size: number): Phaser.GameObjects.Graphics {
        const mark = this.scene.add.graphics({ x, y }).setDepth(DEPTH.bubbles);
        for (const [width, colour] of [[22 * size, 0xffffff], [12 * size, PALETTE.check]]) {
            mark.lineStyle(width, colour).beginPath();
            mark.moveTo(-24 * size, 2 * size).lineTo(-7 * size, 19 * size).lineTo(26 * size, -20 * size);
            mark.strokePath();
        }
        return mark;
    }

    private blocked(thing: number): void {
        const picture = this.sprites[thing];
        if (!picture?.active) return;
        this.bubble?.destroy();
        const back = box(this.scene.add.graphics(), 0, 0, 150, 58, 18, 0xffffff, INK, 3);
        const bubble = (this.bubble = this.scene.add.container(Phaser.Math.Clamp(picture.x, 90, WIDTH - 90), picture.y - 24, [back, label(this.scene, 0, 0, 'Blocked', 28, INK_TEXT)]).setDepth(DEPTH.bubbles));
        this.world.add(bubble);
        bubble.setScale(0.6);
        this.scene.tweens.add({ targets: bubble, scale: 1, duration: 120, ease: 'Back.easeOut' });
        this.scene.tweens.add({ targets: bubble, alpha: 0, delay: MOTION.blockedMs - 180, duration: 180, onComplete: () => bubble.destroy() });
        this.scene.tweens.add({ targets: picture, angle: this.level.things[thing].angle + 4, duration: 55, yoyo: true, repeat: 1 });
        SOUND.blocked();
    }

    // ---- fingers: tap, pinch, drag

    private touches(onTap: (thing: number) => void): void {
        const input = this.scene.input;
        if (input.manager.pointersTotal < 2) input.addPointer(1);
        const inRoom = (pointer: Phaser.Input.Pointer) => pointer.y > HUD.roomTop;
        const down = () => input.manager.pointers.filter((pointer) => pointer.isDown && pointer !== input.mousePointer);

        input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
            const fingers = down();
            if (fingers.length >= 2 && this.guided === null) {
                this.pinch = { apart: Phaser.Math.Distance.Between(fingers[0].x, fingers[0].y, fingers[1].x, fingers[1].y), zoom: this.world.scale };
                if (this.finger) this.finger.moved = true;
            } else if (inRoom(pointer)) this.finger = { x: pointer.x, y: pointer.y, moved: false };
        });
        input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
            const fingers = down();
            if (this.pinch && fingers.length >= 2) {
                const apart = Phaser.Math.Distance.Between(fingers[0].x, fingers[0].y, fingers[1].x, fingers[1].y);
                this.zoomAt((fingers[0].x + fingers[1].x) / 2, (fingers[0].y + fingers[1].y) / 2, (this.pinch.zoom * apart) / Math.max(1, this.pinch.apart));
            } else if (this.finger && pointer.isDown && !this.pinch) {
                if (!this.finger.moved && Phaser.Math.Distance.Between(pointer.x, pointer.y, this.finger.x, this.finger.y) > LOOK_DRAG) this.finger.moved = true;
                if (this.finger.moved && this.world.scale > 1) {
                    this.world.x += pointer.x - pointer.prevPosition.x;
                    this.world.y += pointer.y - pointer.prevPosition.y;
                    this.keepRoomOnScreen();
                }
            }
        });
        input.on('pointerup', (pointer: Phaser.Input.Pointer) => {
            const finger = this.finger;
            if (down().length < 2) this.pinch = undefined;
            if (down().length === 0) this.finger = undefined;
            if (!finger || finger.moved || !inRoom(pointer)) return;
            const hit = this.thingAt(pointer.x, pointer.y);
            if (hit >= 0 && (this.guided === null || hit === this.guided)) onTap(hit);
        });
        input.on('wheel', (pointer: Phaser.Input.Pointer, _over: unknown, _dx: number, dy: number) => {
            if (this.guided === null) this.zoomAt(pointer.x, pointer.y, this.world.scale * (dy > 0 ? 0.9 : 1.1));
        });
    }

    /** Makes the room bigger or smaller around the point under the fingers. */
    private zoomAt(x: number, y: number, zoom: number): void {
        const next = Phaser.Math.Clamp(zoom, 1, LOOK_ZOOM);
        const roomX = (x - this.world.x) / this.world.scale;
        const roomY = (y - this.world.y) / this.world.scale;
        this.world.setScale(next).setPosition(x - roomX * next, y - roomY * next);
        this.keepRoomOnScreen();
    }

    private keepRoomOnScreen(): void {
        const zoom = this.world.scale;
        this.world.x = Phaser.Math.Clamp(this.world.x, WIDTH * (1 - zoom), 0);
        this.world.y = Phaser.Math.Clamp(this.world.y, HEIGHT * (1 - zoom), 0);
    }

    /** A thing that leaves the room stops following the zoom: it goes on from where it is seen on the screen. */
    private lift(picture: Phaser.GameObjects.Image): void {
        if (picture.parentContainer !== this.world) return;
        const zoom = this.world.scale;
        const x = this.world.x + picture.x * zoom;
        const y = this.world.y + picture.y * zoom;
        this.world.remove(picture);
        picture.addToDisplayList();
        picture.setPosition(x, y).setScale(picture.scale * zoom);
    }

    // ---- the guided first taps

    /** Darkens the screen but for this thing and the basket it goes to, and points at the thing. null: the dark goes; with farewell, a bubble sends the player off. */
    guide(thing: number | null, place = 0, farewell = false): void {
        for (const part of this.guideParts) part.destroy();
        this.guideParts = [];
        if (this.scene.textures.exists('guide-dark')) this.scene.textures.remove('guide-dark');
        this.guided = thing;
        if (thing === null) {
            if (farewell) this.say('Alright, you take it from here!');
            return;
        }
        this.zoomAt(0, 0, 1);
        const picture = this.sprites[thing];
        const dark = this.scene.textures.createCanvas('guide-dark', WIDTH, HEIGHT)!;
        const pen = dark.getContext();
        pen.fillStyle = 'rgba(20, 12, 8, 0.66)';
        pen.fillRect(0, 0, WIDTH, HEIGHT);
        pen.globalCompositeOperation = 'destination-out';
        for (const [x, y, reach] of [[picture.x, picture.y, Math.max(picture.displayWidth, picture.displayHeight) * 0.72], [HUD.crateXs[place], HUD.crateY - 24, 150]]) {
            const light = pen.createRadialGradient(x, y, reach * 0.72, x, y, reach);
            light.addColorStop(0, 'rgba(0, 0, 0, 1)');
            light.addColorStop(1, 'rgba(0, 0, 0, 0)');
            pen.fillStyle = light;
            pen.beginPath();
            pen.arc(x, y, reach, 0, Math.PI * 2);
            pen.fill();
        }
        dark.refresh();
        const shade = this.scene.add.image(0, 0, 'guide-dark').setOrigin(0).setDepth(DEPTH.guide);

        // A pointing hand: a finger and a fist, white with the drawn edge.
        const hand = this.scene.add.graphics({ x: picture.x + 46, y: picture.y + 58 }).setDepth(DEPTH.guide + 1).setAngle(-24);
        for (const [grow, colour] of [[5, INK], [0, 0xffffff]]) {
            hand.fillStyle(colour);
            hand.fillRoundedRect(-13 - grow, -62 - grow, 26 + grow * 2, 74 + grow * 2, 13 + grow);
            hand.fillRoundedRect(-30 - grow, -6 - grow, 62 + grow * 2, 56 + grow * 2, 20 + grow);
        }
        this.scene.tweens.add({ targets: hand, x: hand.x + 14, y: hand.y + 18, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        this.guideParts = [shade, hand];
    }

    private say(words: string): void {
        const text = label(this.scene, 0, 0, words, 32, INK_TEXT);
        const back = box(this.scene.add.graphics(), 0, 0, text.width + 64, 84, 26, 0xffffff, INK, 4);
        const bubble = this.scene.add.container(WIDTH / 2, 1060, [back, text]).setDepth(DEPTH.bubbles).setScale(0.6);
        this.scene.tweens.add({ targets: bubble, scale: 1, duration: 160, ease: 'Back.easeOut' });
        this.scene.tweens.add({ targets: bubble, alpha: 0, delay: 2300, duration: 260, onComplete: () => bubble.destroy() });
    }

    // ---- flights

    private flyToStand(thing: number, basket: number, place: number, ms: number): void {
        const picture = this.sprites[thing];
        if (!picture.active) return;
        this.scene.tweens.killTweensOf(picture);
        this.lift(picture);
        picture.setDepth(DEPTH.flying);
        const small = Math.min(picture.scale, 86 / Math.max(picture.width, picture.height));
        this.scene.tweens.add({
            targets: picture, x: HUD.crateXs[place], y: HUD.crateY - HUD.crateHeight / 2 - 4, scale: small, angle: picture.angle + 10, duration: ms, ease: 'Sine.easeIn',
            onComplete: () => {
                picture.destroy();
                this.landed(basket);
            }
        });
    }

    private landed(basket: number): void {
        const stand = this.stands.get(basket);
        if (!stand) return;
        stand.filled++;
        stand.count.setText(`${stand.filled}/${stand.total}`);
        this.scene.tweens.add({ targets: stand.all, scaleY: 0.93, duration: 60, yoyo: true });
        SOUND.land();
    }

    private slotScale(picture: Phaser.GameObjects.Image): number {
        return (HUD.slot - 8) / Math.max(picture.width, picture.height);
    }

    private flyToTray(thing: number): void {
        const slot = this.tray.indexOf(thing);
        const picture = this.sprites[thing];
        if (slot < 0 || !picture.active) return;
        this.scene.tweens.killTweensOf(picture);
        this.lift(picture);
        picture.setDepth(DEPTH.flying);
        this.scene.tweens.add({
            targets: picture, x: this.slotXs[slot], y: HUD.trayY, scale: this.slotScale(picture), angle: 0, duration: MOTION.trayMs, ease: 'Sine.easeOut',
            onComplete: () => picture.setDepth(DEPTH.tray + 1)
        });
        SOUND.tray();
    }

    /** What stays in the tray closes up to the left. */
    private settleTray(): void {
        this.tray.forEach((thing, slot) => {
            const picture = this.sprites[thing];
            if (!picture.active) return;
            this.scene.tweens.killTweensOf(picture);
            this.lift(picture);
            this.scene.tweens.add({ targets: picture, x: this.slotXs[slot], y: HUD.trayY, scale: this.slotScale(picture), angle: 0, duration: 180, onComplete: () => picture.setDepth(DEPTH.tray + 1) });
        });
    }

    // ---- baskets

    private makeStand(basket: number, place: number, filled: number): Stand {
        const { kind, count } = this.level.baskets[basket];
        const width = HUD.crateWidth;
        const height = HUD.crateHeight;
        const all = this.scene.add.container(HUD.crateXs[place], HUD.crateY).setDepth(DEPTH.stands);

        // What the basket is for, looking out of its top: up to three different pictures of that kind.
        const arts = [...new Set(this.level.things.filter((thing) => thing.kind === kind).map((thing) => thing.art))].slice(0, 3);
        const spots = [[-54, -84, -14], [52, -82, 12], [0, -96, 3]];
        arts.forEach((art, i) => {
            const sample = this.scene.add.image(spots[i][0], spots[i][1], art).setAngle(spots[i][2]);
            sample.setScale(84 / Math.max(sample.width, sample.height));
            all.add(sample);
        });

        const crate = this.scene.add.graphics();
        box(crate, 0, 0, width, height, 14, PALETTE.crate);
        crate.fillStyle(PALETTE.crateRim).fillRoundedRect(-width / 2 + 8, -height / 2 + 8, width - 16, 14, 6);
        const name = label(this.scene, 0, -8, kindName(kind), 36, INK_TEXT);
        if (name.width > width - 28) name.setFontSize(Math.floor((36 * (width - 28)) / name.width));
        const pill = box(this.scene.add.graphics(), 0, height / 2 - 8, 98, 44, 12, PALETTE.pill, PALETTE.pillEdge, 4);
        const text = label(this.scene, 0, height / 2 - 8, `${filled}/${count}`, 30, PALETTE.pillText);

        const tag = this.scene.add.graphics();
        box(tag, -width / 2 + 34, -height / 2 - 4, 80, 36, 18, PALETTE.fillTag, INK, 3);
        camera(tag, -width / 2 + 56, -height / 2 - 4, 22, 0xffffff);
        const fill = label(this.scene, -width / 2 + 22, -height / 2 - 4, 'Fill', 22, PALETTE.white);

        all.add([crate, name, pill, text, tag, fill]);
        const stand = { all, count: text, filled, total: count };
        this.stands.set(basket, stand);
        return stand;
    }

    /** The stand that an advert would open in the game we follow. Here it is only shown. */
    private adStand(place: number): void {
        const panel = box(this.scene.add.graphics(), 0, 0, HUD.crateWidth, HUD.crateHeight, 14, PALETTE.adPanel, INK, 4);
        camera(panel, 0, 36, 40, 0xffffff);
        const text = label(this.scene, 0, -22, 'Unlock with\nAd', 26, PALETTE.white, { align: 'center' });
        this.scene.add.container(HUD.crateXs[place], HUD.crateY, [panel, text]).setDepth(DEPTH.stands);
    }

    private leave(basket: number, place: number): void {
        const stand = this.stands.get(basket);
        if (!stand) return;
        this.stands.delete(basket);
        const mark = this.check(HUD.crateXs[place], HUD.crateY, 1.5);
        this.scene.tweens.add({ targets: mark, alpha: 0, y: mark.y - 70, delay: MOTION.donePauseMs, duration: MOTION.crateOutMs, onComplete: () => mark.destroy() });
        this.scene.tweens.add({ targets: stand.all, y: stand.all.y - 90, alpha: 0, delay: MOTION.donePauseMs / 2, duration: MOTION.crateOutMs, ease: 'Sine.easeIn', onComplete: () => stand.all.destroy() });
        this.nice(HUD.crateXs[place]);
        SOUND.basket();
    }

    private come(basket: number, place: number): void {
        const stand = this.makeStand(basket, place, 0);
        stand.all.setY(HUD.crateY - 130).setAlpha(0);
        this.scene.tweens.add({ targets: stand.all, y: HUD.crateY, alpha: 1, duration: MOTION.crateInMs, ease: 'Back.easeOut' });
    }

    private nice(x: number): void {
        const text = label(this.scene, x, 150, 'NICE!', 58, '#ffd23c', { stroke: INK_TEXT, strokeThickness: 10 }).setAngle(-6).setDepth(DEPTH.bubbles).setScale(0.4);
        this.scene.tweens.add({ targets: text, scale: 1, duration: 160, ease: 'Back.easeOut' });
        this.scene.tweens.add({ targets: text, alpha: 0, y: 110, delay: 620, duration: 220, onComplete: () => text.destroy() });
    }

    // ---- the head of the screen

    private head(onGear: () => void): void {
        const band = this.scene.add.graphics().setDepth(DEPTH.hud);
        band.fillStyle(PALETTE.band).fillRect(0, 0, WIDTH, HUD.bandHeight);
        band.fillStyle(PALETTE.bandEdge).fillRect(0, HUD.bandHeight - 5, WIDTH, 5);
        label(this.scene, HUD.name.x, HUD.name.y, this.level.name, 36, PALETTE.white, { stroke: INK_TEXT, strokeThickness: 7 }).setOrigin(1, 0.5).setDepth(DEPTH.hud + 1);

        // A white flower with a hole in the middle: the settings button of the game we follow.
        const gear = this.scene.add.graphics({ x: HUD.gear.x, y: HUD.gear.y }).setDepth(DEPTH.hud + 1);
        for (const [grow, colour] of [[4, INK], [0, 0xffffff]]) {
            gear.fillStyle(colour);
            for (let petal = 0; petal < 8; petal++) gear.fillCircle(Math.cos((petal * Math.PI) / 4) * 24, Math.sin((petal * Math.PI) / 4) * 24, 12 + grow);
            gear.fillCircle(0, 0, 24 + grow);
        }
        gear.fillStyle(INK).fillCircle(0, 0, 13);
        gear.fillStyle(PALETTE.band).fillCircle(0, 0, 9);
        this.scene.add.zone(HUD.gear.x, HUD.gear.y, 100, 100).setInteractive().setDepth(DEPTH.hud + 2).on('pointerup', onGear);
    }

    private trayBar(slots: number): void {
        const all = slots + HUD.lockedSlots;
        const bar = this.scene.add.graphics().setDepth(DEPTH.tray);
        box(bar, WIDTH / 2, HUD.trayY, HUD.trayWidth, HUD.trayHeight, 18, PALETTE.trayBar, PALETTE.trayEdge, 4);
        const span = all * HUD.slot + (all - 1) * HUD.slotGap;
        for (let slot = 0; slot < all; slot++) {
            const x = WIDTH / 2 - span / 2 + HUD.slot / 2 + slot * (HUD.slot + HUD.slotGap);
            this.slotXs[slot] = x;
            const locked = slot >= slots;
            box(bar, x, HUD.trayY, HUD.slot, HUD.slot, 8, locked ? PALETTE.slotLocked : PALETTE.slot, locked ? 0x2b2826 : 0xd9ccae, 3);
            if (locked) camera(bar, x, HUD.trayY, 34, 0xffffff);
        }
    }
}
