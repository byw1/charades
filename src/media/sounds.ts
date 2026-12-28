import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

/**
 * Sound effects.
 *
 * Eight short sounds, made with ElevenLabs sound effects (trimmed, peak
 * normalised, mono 32 kHz WAV) and bundled with the app, so they play offline
 * and instantly. Each gets one player, loaded
 * once and rewound to replay. Sounds mix with whatever music is playing.
 *
 * They play with the ring/silent switch on silent too. Most phones at a party
 * sit on silent, and a game whose sound effects never play reads as broken;
 * the Sound effects switch in Settings is the way to turn them off, and the
 * volume buttons still set how loud they are.
 *
 * A sound that fails to load or play is skipped: it is never worth breaking
 * a round over.
 */

export type SoundName = 'correct' | 'pass' | 'busted' | 'tick' | 'go' | 'timeup' | 'win' | 'cheer';

const SOURCES: Record<SoundName, number> = {
  correct: require('../../assets/sounds/correct.wav') as number,
  pass: require('../../assets/sounds/pass.wav') as number,
  busted: require('../../assets/sounds/busted.wav') as number,
  tick: require('../../assets/sounds/tick.wav') as number,
  go: require('../../assets/sounds/go.wav') as number,
  timeup: require('../../assets/sounds/timeup.wav') as number,
  win: require('../../assets/sounds/win.wav') as number,
  cheer: require('../../assets/sounds/cheer.wav') as number,
};

const players = new Map<SoundName, AudioPlayer>();
let audioMode: Promise<void> | null = null;

/** Sets the app's audio session once, before the first sound is made. */
function configureAudio(): Promise<void> {
  audioMode ??= setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'mixWithOthers' }).catch(() => undefined);
  return audioMode;
}

function playerFor(name: SoundName): AudioPlayer | null {
  const existing = players.get(name);
  if (existing) return existing;
  try {
    void configureAudio();
    const player = createAudioPlayer(SOURCES[name]);
    player.volume = name === 'tick' ? 0.6 : 0.9;
    players.set(name, player);
    return player;
  } catch {
    return null;
  }
}

/** Loads every sound ahead of a round, so the first ding isn't late. */
export function preloadSounds(): void {
  for (const name of Object.keys(SOURCES) as SoundName[]) playerFor(name);
}

/** Plays a sound from the top. Fire and forget: a sound never breaks a round. */
export function playSound(name: SoundName): void {
  const player = playerFor(name);
  if (!player) return;
  try {
    // Rewind only a sound that has played before, and play whether or not the
    // rewind worked: a failed seek must not swallow the sound.
    const rewind = player.currentTime > 0 ? player.seekTo(0).catch(() => undefined) : Promise.resolve();
    void Promise.all([configureAudio(), rewind])
      .then(() => player.play())
      .catch(() => undefined);
  } catch {
    // Nothing to do; it was only a sound.
  }
}
