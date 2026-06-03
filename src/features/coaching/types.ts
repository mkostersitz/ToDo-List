import type { PatternType } from '../../shared/types';
export type { PatternType };

export interface HabitLogSummary {
  habitId: string;
  date: string; // YYYY-MM-DD
  dayOfWeek: number; // 0=Sun, 6=Sat
  status: 'done' | 'skip' | 'partial';
  completionHour?: number; // 0-23
}

export interface PatternDetection {
  type: PatternType;
  confidence: number; // 0-1
  evidence: string; // human-readable explanation
  affectedHabitIds: string[];
}

export interface CoachingInsight {
  pattern: PatternDetection;
  suggestion: string; // ends with ? or binary choice
  weekNumber: number; // weeks of data available
}

export type TrustWeek = 1 | 2 | 3 | 4;

export interface CoachingOutput {
  insight: CoachingInsight | null; // null if insufficient data or week 1
  trustWeek: TrustWeek | number;
  dataWeeks: number;
  dismissed: PatternType[];
}
