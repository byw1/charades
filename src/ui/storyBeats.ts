/**
 * The beats of the Wrapped video.
 *
 * The story is drawn by React like any screen. To make a video, the screen is
 * posed at a handful of moments — the big number counting up, each row
 * landing — and each pose is captured as a still. The phone then blends from
 * one still to the next. A dozen or so captures make a smooth eight-second
 * clip, where capturing every frame would take a minute.
 */

export type StoryPose = {
  /** How far the big number has counted, 0 to 1. */
  count: number;
  /** How far each row has landed, 0 (not there) to 1 (in place). */
  rows: number[];
};

export type StoryBeat = {
  pose: StoryPose;
  /** How long the still stays on screen, fade included. */
  durationMs: number;
  /** How long it fades in over the still before it. */
  fadeMs: number;
};

/** The resting pose: everything in place. */
export function restingPose(rowCount: number): StoryPose {
  return { count: 1, rows: Array.from({ length: rowCount }, () => 1) };
}

/** Stories cut off at fifteen seconds; this stays well inside. */
export const FINAL_HOLD_MS = 2600;

export function storyBeats(rowCount: number): StoryBeat[] {
  const beats: StoryBeat[] = [];
  const rows = (landed: number, last = 0) =>
    Array.from({ length: rowCount }, (_, i) => (i < landed ? 1 : i === landed ? last : 0));

  // A beat of nothing but the header, so the video doesn't open mid-motion.
  beats.push({ pose: { count: 0, rows: rows(0) }, durationMs: 450, fadeMs: 0 });

  // The number counts up, quick at first and easing in.
  for (const count of [0.3, 0.6, 0.85, 1]) {
    beats.push({ pose: { count, rows: rows(0) }, durationMs: count === 1 ? 650 : 110, fadeMs: 110 });
  }

  // Each row swoops in and settles.
  for (let i = 0; i < rowCount; i += 1) {
    beats.push({ pose: { count: 1, rows: rows(i, 0.5) }, durationMs: 100, fadeMs: 100 });
    beats.push({ pose: { count: 1, rows: rows(i + 1) }, durationMs: 650, fadeMs: 130 });
  }

  // Hold the finished story long enough to read.
  const last = beats[beats.length - 1]!;
  last.durationMs = Math.max(last.durationMs, FINAL_HOLD_MS);
  return beats;
}

/** How a row looks at a point in its entrance: it rises, grows and fades in. */
export function rowEntrance(landed: number): { opacity: number; translateY: number; scale: number } {
  const p = Math.min(1, Math.max(0, landed));
  return { opacity: Math.min(1, p * 1.6), translateY: (1 - p) * 28, scale: 0.86 + 0.14 * p };
}
