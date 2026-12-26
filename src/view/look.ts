/** Colours, sizes and timing of everything on screen. Nothing here changes who wins. */
export const WIDTH = 780;
export const HEIGHT = 1688;
export const FONT = 'Fredoka, "Arial Rounded MT Bold", Nunito, system-ui, sans-serif';

export const INK = 0x5b3a29;
export const INK_TEXT = '#6b3f2a';

export const PALETTE = {
    home: 0xf2be5c,
    band: 0xf0bb5a,
    bandEdge: 0xd9a044,
    cream: 0xfff8ea,
    crate: 0xfffdf7,
    crateRim: 0xeadfcb,
    pill: 0x8fe3c4,
    pillEdge: 0x2f6b57,
    pillText: '#234d40',
    fillTag: 0xf4914e,
    adPanel: 0x2e2a27,
    trayBar: 0xc8c1b6,
    trayEdge: 0x8a8279,
    slot: 0xfff5dc,
    slotLocked: 0x4b4743,
    teal: 0x5fd0b5,
    tealDark: 0x2f9a84,
    orange: 0xf6a243,
    gold: 0xffc93c,
    greyStar: 0xd9d2c6,
    check: 0x3fc46b,
    danger: 0xf0655a,
    white: '#ffffff'
} as const;

/** Where the parts of the head of the screen sit, measured on frames of the game we follow (projects/tidy-house/reference). */
export const HUD = {
    bandHeight: 112,
    gear: { x: 62, y: 60 },
    name: { x: 750, y: 60 },
    crateY: 246,
    crateWidth: 196,
    crateHeight: 140,
    crateXs: [152, 390, 628],
    trayY: 398,
    trayWidth: 566,
    trayHeight: 100,
    slot: 66,
    slotGap: 10,
    lockedSlots: 2,
    /** Touches above this line belong to the head of the screen, not to the room. */
    roomTop: 456
} as const;

export const DEPTH = { room: 0, things: 10, hud: 500, stands: 600, tray: 650, guide: 700, flying: 900, bubbles: 950, panel: 2000 } as const;

export const MOTION = {
    checkMs: 130,
    flyMs: 400,
    trayMs: 280,
    donePauseMs: 200,
    crateOutMs: 280,
    crateInMs: 320,
    fromTrayGapMs: 110,
    blockedMs: 850,
    resultDelayMs: 450
} as const;

/** What a kind is called on its basket. */
export function kindName(kind: string): string {
    return kind.charAt(0).toUpperCase() + kind.slice(1);
}
