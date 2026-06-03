import { getTrustWeek, canSurfaceInsight, canSuggest, shouldAskConfirmation, formatInsightForTrustLevel } from '../trustTimeline';

describe('getTrustWeek', () => {
  test('0 weeks → trust week 1', () => expect(getTrustWeek(0)).toBe(1));
  test('1 week → trust week 1', () => expect(getTrustWeek(1)).toBe(1));
  test('2 weeks → trust week 2', () => expect(getTrustWeek(2)).toBe(2));
  test('3 weeks → trust week 3', () => expect(getTrustWeek(3)).toBe(3));
  test('4 weeks → trust week 4', () => expect(getTrustWeek(4)).toBe(4));
  test('10 weeks → trust week 4', () => expect(getTrustWeek(10)).toBe(4));
});

describe('canSurfaceInsight', () => {
  test('false for week 1', () => expect(canSurfaceInsight(1)).toBe(false));
  test('true from week 2', () => expect(canSurfaceInsight(2)).toBe(true));
  test('true for week 4+', () => expect(canSurfaceInsight(5)).toBe(true));
});

describe('canSuggest', () => {
  test('false before week 4', () => expect(canSuggest(3)).toBe(false));
  test('true at week 4', () => expect(canSuggest(4)).toBe(true));
  test('true past week 4', () => expect(canSuggest(8)).toBe(true));
});

describe('shouldAskConfirmation', () => {
  test('true only at week 3', () => {
    expect(shouldAskConfirmation(2)).toBe(false);
    expect(shouldAskConfirmation(3)).toBe(true);
    expect(shouldAskConfirmation(4)).toBe(false);
  });
});

describe('formatInsightForTrustLevel', () => {
  test('week 1 returns empty', () => {
    const r = formatInsightForTrustLevel('pattern found', 'try this', 1);
    expect(r.observation).toBe('');
    expect(r.suggestion).toBeNull();
  });

  test('week 2 returns observation only', () => {
    const r = formatInsightForTrustLevel('pattern found', 'try this', 2);
    expect(r.observation).toBe('pattern found');
    expect(r.suggestion).toBeNull();
  });

  test('week 3 returns confirmation question', () => {
    const r = formatInsightForTrustLevel('pattern found', 'try this', 3);
    expect(r.observation).toBe('pattern found');
    expect(r.suggestion).toContain('feel');
  });

  test('week 4+ returns suggestion', () => {
    const r = formatInsightForTrustLevel('pattern found', 'try this?', 4);
    expect(r.suggestion).toBe('try this?');
  });
});
