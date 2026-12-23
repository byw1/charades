import { requireOptionalNativeModule } from 'expo';

/**
 * Turns still frames into a short MP4 on the phone. iOS only; see
 * ios/StoryVideoModule.swift.
 */

export type StoryFrame = {
  /** file:// URI of a PNG or JPEG. */
  uri: string;
  /** How long the still stays on screen, fade included. */
  durationMs: number;
  /** How long it fades in over the still before it. 0 is a cut. */
  fadeMs: number;
};

export type StoryVideoOptions = {
  width: number;
  height: number;
  fps: number;
  /** 0xRRGGBB behind anything a frame doesn't cover. */
  background: number;
};

type StoryVideoNative = {
  encode(frames: StoryFrame[], options: StoryVideoOptions): Promise<string>;
};

// Optional, so Expo Go, Android and tests run without it and simply offer
// the still image.
const native = requireOptionalNativeModule<StoryVideoNative>('StoryVideo');

export const storyVideoAvailable = native !== null;

/** Writes the frames to a temporary MP4 and returns its file:// URI. */
export async function encodeStoryVideo(frames: StoryFrame[], options: StoryVideoOptions): Promise<string> {
  if (!native) throw new Error('Story video is not available on this device.');
  return native.encode(frames, options);
}
