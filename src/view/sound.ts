/** Small made-up sounds, so that a tap can be heard. No sound file: a few tones from the browser. */
let audio: AudioContext | undefined;

function tone(from: number, to: number, startMs: number, lengthMs: number, loud = 0.14, shape: OscillatorType = 'sine'): void {
    try {
        audio ??= new AudioContext();
        if (audio.state === 'suspended') void audio.resume();
        const start = audio.currentTime + startMs / 1000;
        const end = start + lengthMs / 1000;
        const voice = audio.createOscillator();
        const volume = audio.createGain();
        voice.type = shape;
        voice.frequency.setValueAtTime(from, start);
        voice.frequency.exponentialRampToValueAtTime(to, end);
        volume.gain.setValueAtTime(0.0001, start);
        volume.gain.exponentialRampToValueAtTime(loud, start + 0.012);
        volume.gain.exponentialRampToValueAtTime(0.0001, end);
        voice.connect(volume).connect(audio.destination);
        voice.start(start);
        voice.stop(end + 0.02);
    } catch {
        // A browser without sound still plays the game.
    }
}

export const SOUND = {
    take: () => tone(520, 820, 0, 90, 0.12, 'triangle'),
    land: () => tone(660, 440, 0, 110, 0.14),
    tray: () => tone(380, 300, 0, 120, 0.12),
    blocked: () => tone(190, 150, 0, 140, 0.12, 'square'),
    basket: () => {
        tone(660, 660, 0, 110);
        tone(880, 880, 90, 110);
        tone(1320, 1320, 180, 220);
    },
    won: () => [523, 659, 784, 1047, 1319].forEach((pitch, i) => tone(pitch, pitch, i * 110, 260, 0.13, 'triangle')),
    lost: () => {
        tone(330, 260, 0, 260, 0.13, 'triangle');
        tone(250, 170, 220, 420, 0.13, 'triangle');
    }
} as const;
