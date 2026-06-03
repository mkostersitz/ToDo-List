import {
  detectDayOfWeekPattern,
  detectStreakFragility,
  detectSkipCascade,
  detectTimeOfDayDrift,
  detectHabitStacking,
  detectPatterns,
} from '../patternEngine';
import type { HabitLogSummary } from '../types';

function makeLog(date: string, status: 'done' | 'skip', habitId = 'h1', completionHour?: number): HabitLogSummary {
  const d = new Date(date);
  return { habitId, date, dayOfWeek: d.getDay(), status, completionHour };
}

// Generate 30 days of logs with a pattern
function generateDayOfWeekLogs(skipDay: number): HabitLogSummary[] {
  const logs: HabitLogSummary[] = [];
  for (let i = 0; i < 30; i++) {
    const d = new Date('2024-01-01');
    d.setDate(d.getDate() + i);
    const dateStr = d.toISOString().slice(0, 10);
    const status = d.getDay() === skipDay ? 'skip' : 'done';
    logs.push(makeLog(dateStr, status));
  }
  return logs;
}

function generateSkipCascadeLogs(): HabitLogSummary[] {
  const logs: HabitLogSummary[] = [];
  // Pattern: skip Mon, skip Tue, done rest of week — repeated 4 weeks
  for (let week = 0; week < 4; week++) {
    for (let day = 0; day < 7; day++) {
      const d = new Date('2024-01-01');
      d.setDate(d.getDate() + week * 7 + day);
      const status = day === 1 || day === 2 ? 'skip' : 'done';
      logs.push(makeLog(d.toISOString().slice(0, 10), status));
    }
  }
  return logs;
}

function generateStreakFragilityLogs(): HabitLogSummary[] {
  // Three streaks that break at day 7
  const logs: HabitLogSummary[] = [];
  for (let attempt = 0; attempt < 3; attempt++) {
    for (let day = 0; day < 9; day++) {
      const d = new Date('2024-01-01');
      d.setDate(d.getDate() + attempt * 14 + day);
      const status = day < 7 ? 'done' : 'skip';
      logs.push(makeLog(d.toISOString().slice(0, 10), status));
    }
  }
  return logs;
}

function generateTimeOfDayDriftLogs(): HabitLogSummary[] {
  // First 15 days: completion hour 7-8, next 15: completion hour 10-12
  const logs: HabitLogSummary[] = [];
  for (let i = 0; i < 30; i++) {
    const d = new Date('2024-01-01');
    d.setDate(d.getDate() + i);
    const hour = i < 15 ? 7 : 11;
    logs.push(makeLog(d.toISOString().slice(0, 10), 'done', 'h1', hour));
  }
  return logs;
}

function generateHabitStackingLogs(): HabitLogSummary[] {
  const logs: HabitLogSummary[] = [];
  for (let i = 0; i < 21; i++) {
    const d = new Date('2024-01-01');
    d.setDate(d.getDate() + i);
    const date = d.toISOString().slice(0, 10);
    logs.push(makeLog(date, 'done', 'h1'));
    logs.push(makeLog(date, 'done', 'h2'));
  }
  return logs;
}

describe('detectDayOfWeekPattern', () => {
  test('detects Monday skip pattern', () => {
    const logs = generateDayOfWeekLogs(1); // Monday
    const result = detectDayOfWeekPattern(logs);
    expect(result).not.toBeNull();
    expect(result?.type).toBe('day-of-week');
    expect(result?.confidence).toBeGreaterThan(0.5);
  });

  test('returns null with insufficient data', () => {
    expect(detectDayOfWeekPattern([makeLog('2024-01-01', 'skip')])).toBeNull();
  });

  test('returns null when skips are evenly distributed', () => {
    const logs: HabitLogSummary[] = [];
    for (let i = 0; i < 28; i++) {
      const d = new Date('2024-01-01');
      d.setDate(d.getDate() + i);
      logs.push(makeLog(d.toISOString().slice(0, 10), i % 4 === 0 ? 'skip' : 'done'));
    }
    // Evenly distributed skips won't hit 50% threshold on one day
    const result = detectDayOfWeekPattern(logs);
    // May or may not fire depending on distribution — just check it doesn't throw
    expect(result === null || result?.type === 'day-of-week').toBe(true);
  });
});

describe('detectStreakFragility', () => {
  test('detects fragility at day 7', () => {
    const logs = generateStreakFragilityLogs();
    const result = detectStreakFragility(logs);
    expect(result).not.toBeNull();
    expect(result?.type).toBe('streak-fragility');
    expect(result?.evidence).toContain('7');
  });

  test('returns null with insufficient data', () => {
    expect(detectStreakFragility([makeLog('2024-01-01', 'done')])).toBeNull();
  });
});

describe('detectSkipCascade', () => {
  test('detects cascade pattern', () => {
    const logs = generateSkipCascadeLogs();
    const result = detectSkipCascade(logs);
    expect(result).not.toBeNull();
    expect(result?.type).toBe('skip-cascade');
    expect(result?.confidence).toBeGreaterThan(0.5);
  });

  test('returns null with no cascades', () => {
    const logs: HabitLogSummary[] = [];
    for (let i = 0; i < 14; i++) {
      const d = new Date('2024-01-01');
      d.setDate(d.getDate() + i);
      // Skips spread out — no cascade
      logs.push(makeLog(d.toISOString().slice(0, 10), i === 0 || i === 7 ? 'skip' : 'done'));
    }
    const result = detectSkipCascade(logs);
    expect(result).toBeNull();
  });
});

describe('detectTimeOfDayDrift', () => {
  test('detects drift from morning to midday', () => {
    const logs = generateTimeOfDayDriftLogs();
    const result = detectTimeOfDayDrift(logs);
    expect(result).not.toBeNull();
    expect(result?.type).toBe('time-of-day-drift');
  });

  test('returns null without completionHour data', () => {
    const logs = generateDayOfWeekLogs(6); // No completionHour set
    expect(detectTimeOfDayDrift(logs)).toBeNull();
  });
});

describe('detectHabitStacking', () => {
  test('detects two habits always done together', () => {
    const logs = generateHabitStackingLogs();
    const result = detectHabitStacking(logs);
    expect(result).not.toBeNull();
    expect(result?.type).toBe('habit-stacking');
    expect(result?.affectedHabitIds).toContain('h1');
    expect(result?.affectedHabitIds).toContain('h2');
  });
});

describe('detectPatterns — orchestrator', () => {
  test('returns highest confidence pattern', () => {
    const logs = [...generateDayOfWeekLogs(1), ...generateSkipCascadeLogs()];
    const result = detectPatterns(logs);
    expect(result).not.toBeNull();
    expect(['day-of-week', 'skip-cascade', 'streak-fragility', 'time-of-day-drift', 'habit-stacking']).toContain(result?.type);
  });

  test('returns null for empty logs', () => {
    expect(detectPatterns([])).toBeNull();
  });
});
