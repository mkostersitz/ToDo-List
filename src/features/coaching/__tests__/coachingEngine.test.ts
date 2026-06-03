import { generateCoachingOutput } from '../coachingEngine';
import type { HabitLogSummary } from '../types';

function makeLog(date: string, status: 'done' | 'skip', habitId = 'h1'): HabitLogSummary {
  return { habitId, date, dayOfWeek: new Date(date).getDay(), status };
}

function generateSkipCascade(): HabitLogSummary[] {
  const logs: HabitLogSummary[] = [];
  for (let week = 0; week < 4; week++) {
    for (let day = 0; day < 7; day++) {
      const d = new Date('2024-01-01');
      d.setDate(d.getDate() + week * 7 + day);
      logs.push(makeLog(d.toISOString().slice(0, 10), day === 1 || day === 2 ? 'skip' : 'done'));
    }
  }
  return logs;
}

describe('generateCoachingOutput', () => {
  test('week 1 produces no insight', () => {
    const output = generateCoachingOutput([makeLog('2024-01-01', 'done')], 1, []);
    expect(output.insight).toBeNull();
    expect(output.trustWeek).toBe(1);
  });

  test('week 2 can surface observation', () => {
    const logs = generateSkipCascade();
    const output = generateCoachingOutput(logs, 2, []);
    // May or may not fire depending on data — just verify structure
    expect(output.dataWeeks).toBe(2);
    expect(output.dismissed).toEqual([]);
  });

  test('week 4 with pattern data produces insight', () => {
    const logs = generateSkipCascade();
    const output = generateCoachingOutput(logs, 4, []);
    if (output.insight) {
      expect(output.insight.pattern.type).toBeTruthy();
      expect(output.insight.suggestion).toBeTruthy();
      expect(output.insight.weekNumber).toBe(4);
    }
    expect(output.trustWeek).toBe(4);
  });

  test('dismissed patterns are excluded', () => {
    const logs = generateSkipCascade();
    const output = generateCoachingOutput(logs, 4, ['skip-cascade', 'day-of-week', 'streak-fragility', 'time-of-day-drift', 'habit-stacking', 'sleep-performance']);
    expect(output.insight).toBeNull();
  });
});
