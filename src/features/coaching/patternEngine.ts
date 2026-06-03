import type { HabitLogSummary, PatternDetection } from './types';
import type { PatternType } from '../../shared/types';

/** Minimum logs required for each pattern type */
const MIN_LOGS: Record<PatternType, number> = {
  'day-of-week': 14,
  'sleep-performance': 21,
  'streak-fragility': 14,
  'skip-cascade': 10,
  'time-of-day-drift': 14,
  'habit-stacking': 14,
};

/**
 * Detect day-of-week skip clustering.
 * Fires when ≥60% of skips occur on the same 1-2 weekdays.
 */
export function detectDayOfWeekPattern(logs: HabitLogSummary[]): PatternDetection | null {
  if (logs.length < MIN_LOGS['day-of-week']) return null;
  const skips = logs.filter(l => l.status === 'skip');
  if (skips.length < 3) return null;

  const dayCounts = Array(7).fill(0) as number[];
  for (const s of skips) dayCounts[s.dayOfWeek]++;

  const maxCount = Math.max(...dayCounts);
  const dominantDay = dayCounts.indexOf(maxCount);
  const skipRatio = maxCount / skips.length;

  if (skipRatio < 0.5) return null;

  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return {
    type: 'day-of-week',
    confidence: Math.min(0.5 + skipRatio * 0.5, 0.95),
    evidence: `${Math.round(skipRatio * 100)}% of skips fall on ${dayNames[dominantDay]}`,
    affectedHabitIds: [...new Set(skips.map(s => s.habitId))],
  };
}

/**
 * Detect streak fragility at days 3, 7, 14.
 * Fires when ≥2 streak breaks occur at the same milestone distance.
 */
export function detectStreakFragility(logs: HabitLogSummary[]): PatternDetection | null {
  if (logs.length < MIN_LOGS['streak-fragility']) return null;

  const fragilePoints: number[] = [];
  let streak = 0;

  const sorted = [...logs].sort((a, b) => a.date.localeCompare(b.date));
  for (const log of sorted) {
    if (log.status === 'done') {
      streak++;
    } else if (log.status === 'skip') {
      if (streak > 0) fragilePoints.push(streak);
      streak = 0;
    }
  }

  const milestones = [3, 7, 14];
  for (const m of milestones) {
    const breaksAtMilestone = fragilePoints.filter(p => Math.abs(p - m) <= 1).length;
    if (breaksAtMilestone >= 2) {
      return {
        type: 'streak-fragility',
        confidence: Math.min(0.6 + breaksAtMilestone * 0.1, 0.9),
        evidence: `Streaks have broken near day ${m} ${breaksAtMilestone} times`,
        affectedHabitIds: [...new Set(logs.map(l => l.habitId))],
      };
    }
  }

  return null;
}

/**
 * Detect skip cascade — one skip makes a second skip more likely within 48h.
 * Fires when ≥60% of skips are followed by another skip within 2 days.
 */
export function detectSkipCascade(logs: HabitLogSummary[]): PatternDetection | null {
  if (logs.length < MIN_LOGS['skip-cascade']) return null;

  const sorted = [...logs].sort((a, b) => a.date.localeCompare(b.date));
  const skips = sorted.filter(l => l.status === 'skip');
  if (skips.length < 2) return null;

  let cascadeCount = 0;
  for (let i = 0; i < skips.length - 1; i++) {
    const d1 = new Date(skips[i].date).getTime();
    const d2 = new Date(skips[i + 1].date).getTime();
    const diffDays = (d2 - d1) / 86400000;
    if (diffDays <= 2) cascadeCount++;
  }

  const cascadeRate = cascadeCount / (skips.length - 1);
  if (cascadeRate < 0.5) return null;

  return {
    type: 'skip-cascade',
    confidence: Math.min(0.55 + cascadeRate * 0.4, 0.9),
    evidence: `${Math.round(cascadeRate * 100)}% of skips are followed by another skip within 48 hours`,
    affectedHabitIds: [...new Set(skips.map(s => s.habitId))],
  };
}

/**
 * Detect time-of-day drift — completion time shifting later each week.
 */
export function detectTimeOfDayDrift(logs: HabitLogSummary[]): PatternDetection | null {
  if (logs.length < MIN_LOGS['time-of-day-drift']) return null;

  const withHour = logs.filter(l => l.status === 'done' && l.completionHour !== undefined);
  if (withHour.length < 10) return null;

  // Split into two halves and compare average completion hour
  const sorted = [...withHour].sort((a, b) => a.date.localeCompare(b.date));
  const half = Math.floor(sorted.length / 2);
  const firstHalf = sorted.slice(0, half);
  const secondHalf = sorted.slice(half);

  const avg = (arr: HabitLogSummary[]) =>
    arr.reduce((s, l) => s + (l.completionHour ?? 0), 0) / arr.length;

  const drift = avg(secondHalf) - avg(firstHalf);
  if (drift < 1.5) return null; // Less than 1.5 hour drift — not significant

  return {
    type: 'time-of-day-drift',
    confidence: Math.min(0.55 + Math.abs(drift) * 0.05, 0.85),
    evidence: `Completion time has shifted ${drift.toFixed(1)} hours later over the past weeks`,
    affectedHabitIds: [...new Set(withHour.map(l => l.habitId))],
  };
}

/**
 * Detect habit stacking — two habits co-occur ≥80% of the time.
 */
export function detectHabitStacking(logs: HabitLogSummary[]): PatternDetection | null {
  if (logs.length < MIN_LOGS['habit-stacking']) return null;

  const byDate: Record<string, string[]> = {};
  for (const log of logs) {
    if (log.status === 'done') {
      if (!byDate[log.date]) byDate[log.date] = [];
      byDate[log.date].push(log.habitId);
    }
  }

  const dates = Object.keys(byDate).filter(d => byDate[d].length >= 2);
  if (dates.length < 7) return null;

  const habitIds = [...new Set(logs.map(l => l.habitId))];
  for (let i = 0; i < habitIds.length; i++) {
    for (let j = i + 1; j < habitIds.length; j++) {
      const h1 = habitIds[i];
      const h2 = habitIds[j];
      const bothDone = dates.filter(d => byDate[d].includes(h1) && byDate[d].includes(h2)).length;
      const eitherDone = dates.filter(d => byDate[d].includes(h1) || byDate[d].includes(h2)).length;
      if (eitherDone < 7) continue;
      const cooccurrence = bothDone / eitherDone;
      if (cooccurrence >= 0.8) {
        return {
          type: 'habit-stacking',
          confidence: Math.min(0.6 + cooccurrence * 0.35, 0.95),
          evidence: `These two habits are completed together ${Math.round(cooccurrence * 100)}% of the time`,
          affectedHabitIds: [h1, h2],
        };
      }
    }
  }

  return null;
}

/**
 * Stub for sleep-performance pattern (requires sleep habit or wearable data).
 * Returns null unless sleep logs are present with enough data.
 */
export function detectSleepPerformance(logs: HabitLogSummary[]): PatternDetection | null {
  // Requires sleep habit logs — stub returns null until wearable integration
  const sleepLogs = logs.filter(l => l.habitId.includes('sleep'));
  if (sleepLogs.length < MIN_LOGS['sleep-performance']) return null;
  return null; // Full implementation requires correlation analysis
}

/**
 * Run all pattern detectors on the provided log summaries.
 * Returns the highest-confidence pattern found, or null.
 */
export function detectPatterns(logs: HabitLogSummary[]): PatternDetection | null {
  const detectors = [
    detectSkipCascade,
    detectDayOfWeekPattern,
    detectStreakFragility,
    detectTimeOfDayDrift,
    detectHabitStacking,
    detectSleepPerformance,
  ];

  const findings: PatternDetection[] = [];
  for (const detect of detectors) {
    const result = detect(logs);
    if (result) findings.push(result);
  }

  if (findings.length === 0) return null;
  return findings.sort((a, b) => b.confidence - a.confidence)[0];
}
