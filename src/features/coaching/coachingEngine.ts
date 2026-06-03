import { detectPatterns } from './patternEngine';
import { getTrustWeek, canSurfaceInsight, formatInsightForTrustLevel } from './trustTimeline';
import type { HabitLogSummary, CoachingOutput, PatternType } from './types';

const SUGGESTIONS: Record<PatternType, string> = {
  'day-of-week': 'Would a lighter version on that day work better, or would you rather skip it intentionally?',
  'sleep-performance': 'Would tracking your sleep help you see the connection more clearly?',
  'streak-fragility': 'Would you like a grace day built in so one skip does not break the streak?',
  'skip-cascade': 'Would a 5-minute version of the habit help on the days after a skip?',
  'time-of-day-drift': 'Would an earlier reminder help, or is the later time working fine?',
  'habit-stacking': 'Would you like to pair these two habits so they are always scheduled together?',
};

export function generateCoachingOutput(
  logs: HabitLogSummary[],
  dataWeeks: number,
  dismissed: PatternType[]
): CoachingOutput {
  const trustWeek = getTrustWeek(dataWeeks);

  if (!canSurfaceInsight(dataWeeks)) {
    return { insight: null, trustWeek, dataWeeks, dismissed };
  }

  const pattern = detectPatterns(logs.filter(l => !dismissed.includes(
    // We can only filter by habit, not pattern type — filter dismissed after detection
    l.habitId as never
  )));

  if (!pattern || dismissed.includes(pattern.type)) {
    return { insight: null, trustWeek, dataWeeks, dismissed };
  }

  const suggestion = SUGGESTIONS[pattern.type] ?? 'What do you think?';
  const formatted = formatInsightForTrustLevel(pattern.evidence, suggestion, dataWeeks);

  if (!formatted.observation) {
    return { insight: null, trustWeek, dataWeeks, dismissed };
  }

  return {
    insight: {
      pattern,
      suggestion: formatted.suggestion ?? '',
      weekNumber: dataWeeks,
    },
    trustWeek,
    dataWeeks,
    dismissed,
  };
}
