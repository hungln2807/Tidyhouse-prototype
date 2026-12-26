/** Colours, sizes and timing of everything on screen. Nothing here changes who wins. */
export const WIDTH = 780;
export const HEIGHT = 1688;
export const FONT = 'Arial Rounded MT Bold, Nunito, system-ui, sans-serif';
export const PICTURE_FONT = 'Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji, sans-serif';

export const PALETTE = {
    background: 0x2b2340,
    panel: 0x3d3360,
    board: 0xe9d8b8,
    boardEdge: 0xc9b48c,
    accent: 0x5ce08a,
    danger: 0xff5d6c,
    slot: 0x4b4075,
    text: '#ffffff',
    quiet: '#b9b0dc'
} as const;

/** How each kind of thing looks: its picture and the colour of its tile. */
export const KINDS: Record<string, { picture: string; colour: number }> = {
    S: { picture: '🧦', colour: 0xff9fb2 },
    B: { picture: '📚', colour: 0x7fb2ff },
    C: { picture: '☕', colour: 0xd8b48a },
    T: { picture: '👕', colour: 0x74dba8 },
    Y: { picture: '🧸', colour: 0xffcf6b },
    P: { picture: '🪴', colour: 0xa6d977 }
};

/** The floor: where its top left corner is, and how many pixels one step of the floor grid is. */
export const ROOM = { x: 40, y: 560, step: 70, columns: 10, rows: 12 } as const;
export const BASKETS = { y: 330, width: 300, height: 200, gap: 40, nextY: 482 } as const;
export const TRAY = { y: 1568, slot: 116, gap: 14 } as const;

export const MOTION = { flyMs: 170, trayMs: 140, refuseMs: 55, basketMs: 180, resultDelayMs: 300 } as const;
