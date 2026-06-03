import type { TrustWeek } from './types';

/**
 * Trust timeline gates coaching output by weeks of data available.
 * Week 1: silent observation only — no output
 * Week 2: one neutral observation, no suggestions
 * Week 3: one pattern surfaced with confirmation question
 * Week 4+: one suggestion per session, framed as option not prescription
 */
export function getTrustWeek(dataWeeks: number): TrustWeek | number {
  if (dataWeeks < 1) return 1;
  if (dataWeeks === 1) return 1;
  if (dataWeeks === 2) return 2;
  if (dataWeeks === 3) return 3;
  return 4;
}

export function canSurfaceInsight(dataWeeks: number): boolean {
  return dataWeeks >= 2;
}

export function canSuggest(dataWeeks: number): boolean {
  return dataWeeks >= 4;
}

export function shouldAskConfirmation(dataWeeks: number): boolean {
  return dataWeeks === 3;
}

export function formatInsightForTrustLevel(
  insight: string,
  suggestion: string,
  dataWeeks: number
): { observation: string; suggestion: string | null } {
  const trustWeek = getTrustWeek(dataWeeks);
  if (trustWeek === 1) return { observation: '', suggestion: null };
  if (trustWeek === 2) return { observation: insight, suggestion: null };
  if (trustWeek === 3) return { observation: insight, suggestion: `Does this match how your week feels? ${suggestion}` };
  return { observation: insight, suggestion };
}
