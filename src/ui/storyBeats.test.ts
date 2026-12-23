import { FINAL_HOLD_MS, restingPose, rowEntrance, storyBeats } from './storyBeats';

describe('storyBeats', () => {
  it('counts up, lands every row in order, and ends at rest', () => {
    const beats = storyBeats(3);
    expect(beats[0]!.pose).toEqual({ count: 0, rows: [0, 0, 0] });
    expect(beats.at(-1)!.pose).toEqual(restingPose(3));
    expect(beats.at(-1)!.durationMs).toBe(FINAL_HOLD_MS);

    // Rows never go backwards from one beat to the next.
    for (let i = 1; i < beats.length; i += 1) {
      beats[i]!.pose.rows.forEach((landed, row) => expect(landed).toBeGreaterThanOrEqual(beats[i - 1]!.pose.rows[row]!));
    }
  });

  it('fits a five-row story inside a Story’s fifteen seconds', () => {
    const total = storyBeats(5).reduce((sum, beat) => sum + beat.durationMs, 0);
    expect(total).toBeGreaterThan(5_000);
    expect(total).toBeLessThan(12_000);
  });

  it('works with no rows at all', () => {
    expect(storyBeats(0).at(-1)!.pose).toEqual({ count: 1, rows: [] });
  });

  it('eases a row from hidden to in place', () => {
    expect(rowEntrance(0)).toEqual({ opacity: 0, translateY: 28, scale: 0.86 });
    expect(rowEntrance(1)).toEqual({ opacity: 1, translateY: 0, scale: 1 });
  });
});
