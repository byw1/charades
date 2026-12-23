import { DAYS_BETWEEN_ASKS, parseReviewMemory, shouldAskForReview } from './reviewPrompt';

const DAY = 24 * 60 * 60 * 1_000;

describe('shouldAskForReview', () => {
  it('waits for a few finished games', () => {
    expect(shouldAskForReview({ gamesFinished: 2, lastAskedAt: null }, 0)).toBe(false);
    expect(shouldAskForReview({ gamesFinished: 3, lastAskedAt: null }, 0)).toBe(true);
  });

  it('leaves a long gap between asks', () => {
    const asked = 1_000 * DAY;
    expect(shouldAskForReview({ gamesFinished: 9, lastAskedAt: asked }, asked + 30 * DAY)).toBe(false);
    expect(shouldAskForReview({ gamesFinished: 9, lastAskedAt: asked }, asked + DAYS_BETWEEN_ASKS * DAY)).toBe(true);
  });
});

describe('parseReviewMemory', () => {
  it('starts fresh on nothing or junk', () => {
    expect(parseReviewMemory(null)).toEqual({ gamesFinished: 0, lastAskedAt: null });
    expect(parseReviewMemory('{oops')).toEqual({ gamesFinished: 0, lastAskedAt: null });
    expect(parseReviewMemory('{"gamesFinished":-4,"lastAskedAt":"x"}')).toEqual({ gamesFinished: 0, lastAskedAt: null });
  });

  it('round-trips what it stored', () => {
    expect(parseReviewMemory('{"gamesFinished":5,"lastAskedAt":42}')).toEqual({ gamesFinished: 5, lastAskedAt: 42 });
  });
});
