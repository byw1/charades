import {
  AudioQuality,
  createAudioPlayer,
  getRecordingPermissionsAsync,
  IOSOutputFormat,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  type AudioPlayer,
  type RecordingOptions,
} from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import { MAX_AUDIO_DATA_LENGTH } from '@/decks/types';

/**
 * Voice cards.
 *
 * You record yourself saying a card, and the clip plays when that card is
 * guessed: Grandma shouting "Meatloaf!" the moment the room gets it. It is
 * a reveal, never a clue, so it cannot spoil the round for the guesser.
 *
 * Clips are short mono AAC, small enough to keep inside the card as a data
 * URI, the way photos are. Nothing is uploaded and nothing is left behind in
 * the app's files: the clip goes when the card goes. To play one it is
 * written to a cache file, named after the clip, and played from there.
 */

/** Mono speech at 32 kbps: about 4 KB a second, clear enough for a voice. */
export const VOICE_RECORDING: RecordingOptions = {
  extension: '.m4a',
  sampleRate: 22050,
  numberOfChannels: 1,
  bitRate: 32000,
  android: {
    extension: '.m4a',
    outputFormat: 'mpeg4',
    audioEncoder: 'aac',
  },
  ios: {
    outputFormat: IOSOutputFormat.MPEG4AAC,
    audioQuality: AudioQuality.MEDIUM,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
  web: {
    mimeType: 'audio/webm',
    bitsPerSecond: 32000,
  },
};

const DATA_URI_PREFIX = 'data:audio/mp4;base64,';

/** Asks for the microphone the first time; true once it is allowed. */
export async function ensureMicrophone(): Promise<boolean> {
  try {
    const current = await getRecordingPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    return (await requestRecordingPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

/**
 * Switches the audio session to recording, or back to playback. While it
 * records, iOS routes sound to the earpiece, so it has to go back to playback
 * straight after or every sound effect comes out quietly.
 */
export async function setRecording(on: boolean): Promise<void> {
  try {
    await setAudioModeAsync({ allowsRecording: on, playsInSilentMode: true, interruptionMode: 'mixWithOthers' });
  } catch {
    // A failed switch only matters if recording then fails, which says so.
  }
}

/** A finished recording, read into a data URI. Null if it is missing or too long. */
export async function recordingToClip(uri: string | null): Promise<string | null> {
  if (!uri) return null;
  try {
    const file = new File(uri);
    const base64 = await file.base64();
    // The recording is ours now; the temporary file is not needed.
    try {
      file.delete();
    } catch {
      // Left for the system to clear with the rest of the cache.
    }
    const clip = `${DATA_URI_PREFIX}${base64}`;
    return base64.length > 0 && clip.length <= MAX_AUDIO_DATA_LENGTH ? clip : null;
  } catch {
    return null;
  }
}

/** A short stable name for a clip, so replaying one does not write it again. */
export function clipFileName(clip: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < clip.length; i += 1) {
    hash ^= clip.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return `voice-${(hash >>> 0).toString(36)}-${clip.length.toString(36)}.m4a`;
}

/** The base64 body of a voice data URI, or null if it is not one. */
export function clipBody(clip: string): string | null {
  const comma = clip.indexOf(',');
  if (!clip.startsWith('data:audio/') || comma < 0) return null;
  const body = clip.slice(comma + 1);
  return body.length > 0 ? body : null;
}

function clipFile(clip: string): File | null {
  const body = clipBody(clip);
  if (!body) return null;
  try {
    const file = new File(Paths.cache, clipFileName(clip));
    if (!file.exists) {
      file.create();
      file.write(body, { encoding: 'base64' });
    }
    return file;
  } catch {
    return null;
  }
}

let player: AudioPlayer | null = null;

/** Stops whatever clip is playing. */
export function stopVoice(): void {
  try {
    player?.pause();
    player?.remove();
  } catch {
    // Already gone.
  }
  player = null;
}

/**
 * Plays a clip from the top, cutting off any clip already playing, so a fast
 * run of guesses never stacks voices on top of each other. Fire and forget:
 * a clip that will not play is skipped.
 */
export function playVoice(clip: string | undefined | null): void {
  stopVoice();
  if (!clip) return;
  const file = clipFile(clip);
  if (!file) return;
  try {
    player = createAudioPlayer({ uri: file.uri });
    player.volume = 1;
    player.play();
  } catch {
    player = null;
  }
}
