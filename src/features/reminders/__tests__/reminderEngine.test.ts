import {
  isQuietHours,
  isDailyCapReached,
  buildReminderMessage,
  shouldSendScheduled,
  shouldSendStreakGuard,
  shouldSendSkipCascade,
  shouldSendMilestoneApproach,
  createReminder,
} from '../reminderEngine';
import type { Reminder, ReminderConfig } from '../types';
import type { Habit, HabitLog, Streak } from '../../../shared/types';

const config: ReminderConfig = { quietHoursStart: 22, quietHoursEnd: 7, maxPerDay: 3 };

const habit: Habit = {
  id: 'h1', name: 'Morning run', frequency: 'daily',
  createdAt: '2024-01-01T00:00:00Z', reminderTime: '08:00',
};

const streak: Streak = { habitId: 'h1', currentStreak: 10, longestStreak: 10, lastCompletedDate: '2024-01-09' };

function makeLog(date: string, status: HabitLog['status'] = 'done'): HabitLog {
  return { id: `l-${date}`, habitId: 'h1', date, status, loggedAt: `${date}T09:00:00Z`, source: 'tap' };
}

function makeReminder(habitId: string, date: string, dismissed = false): Reminder {
  return { id: 'r1', habitId, habitName: 'run', type: 'scheduled', message: 'test', scheduledFor: `${date}T08:00:00Z`, dismissed };
}

describe('isQuietHours', () => {
  test('quiet at 23:00 (overnight range)', () => {
    expect(isQuietHours(new Date('2024-01-10T23:00:00'), config)).toBe(true);
  });
  test('quiet at 06:00 (early morning)', () => {
    expect(isQuietHours(new Date('2024-01-10T06:00:00'), config)).toBe(true);
  });
  test('not quiet at 10:00', () => {
    expect(isQuietHours(new Date('2024-01-10T10:00:00'), config)).toBe(false);
  });
  test('not quiet at 21:59', () => {
    expect(isQuietHours(new Date('2024-01-10T21:59:00'), config)).toBe(false);
  });
  test('same-day quiet hours work', () => {
    const daytimeConfig: ReminderConfig = { quietHoursStart: 9, quietHoursEnd: 12, maxPerDay: 3 };
    expect(isQuietHours(new Date('2024-01-10T10:00:00'), daytimeConfig)).toBe(true);
    expect(isQuietHours(new Date('2024-01-10T08:00:00'), daytimeConfig)).toBe(false);
  });
});

describe('isDailyCapReached', () => {
  test('false when below cap', () => {
    const reminders = [makeReminder('h1', '2024-01-10'), makeReminder('h2', '2024-01-10')];
    expect(isDailyCapReached(reminders, new Date('2024-01-10T10:00:00'), config)).toBe(false);
  });
  test('true when at cap (3)', () => {
    const reminders = ['h1','h2','h3'].map(id => makeReminder(id, '2024-01-10'));
    expect(isDailyCapReached(reminders, new Date('2024-01-10T10:00:00'), config)).toBe(true);
  });
  test('dismissed reminders do not count toward cap', () => {
    const reminders = ['h1','h2','h3'].map(id => makeReminder(id, '2024-01-10', true));
    expect(isDailyCapReached(reminders, new Date('2024-01-10T10:00:00'), config)).toBe(false);
  });
});

describe('buildReminderMessage', () => {
  test('scheduled message', () => {
    const msg = buildReminderMessage('scheduled', 'Morning run');
    expect(msg).toContain('Morning run');
    expect(msg).toContain('Ready?');
  });
  test('streak-guard message includes streak count', () => {
    const msg = buildReminderMessage('streak-guard', 'run', 15);
    expect(msg).toContain('15');
  });
  test('milestone-approach message includes milestone', () => {
    const msg = buildReminderMessage('milestone-approach', 'run', undefined, 7);
    expect(msg).toContain('7');
  });
  test('all types produce non-empty strings', () => {
    const types = ['scheduled', 'at-risk', 'streak-guard', 'skip-cascade', 'milestone-approach'] as const;
    for (const type of types) {
      expect(buildReminderMessage(type, 'run', 10, 7).length).toBeGreaterThan(5);
    }
  });
});

describe('shouldSendScheduled', () => {
  test('fires when past reminder time and not logged', () => {
    const now = new Date('2024-01-10T09:00:00');
    expect(shouldSendScheduled(habit, [], [], now, config)).toBe(true);
  });
  test('does not fire before reminder time', () => {
    const now = new Date('2024-01-10T07:00:00');
    expect(shouldSendScheduled(habit, [], [], now, config)).toBe(false);
  });
  test('does not fire when already logged today', () => {
    const now = new Date('2024-01-10T09:00:00');
    expect(shouldSendScheduled(habit, [makeLog('2024-01-10')], [], now, config)).toBe(false);
  });
  test('does not fire during quiet hours', () => {
    const now = new Date('2024-01-10T23:00:00');
    expect(shouldSendScheduled(habit, [], [], now, config)).toBe(false);
  });
  test('does not fire when cap reached', () => {
    const now = new Date('2024-01-10T09:00:00');
    const reminders = ['h2','h3','h4'].map(id => makeReminder(id, '2024-01-10'));
    expect(shouldSendScheduled(habit, [], reminders, now, config)).toBe(false);
  });
});

describe('shouldSendStreakGuard', () => {
  test('fires after 20:00 with streak ≥7 and not logged', () => {
    const now = new Date('2024-01-10T20:30:00');
    expect(shouldSendStreakGuard(habit, [], streak, [], now, config)).toBe(true);
  });
  test('does not fire before 20:00', () => {
    const now = new Date('2024-01-10T19:59:00');
    expect(shouldSendStreakGuard(habit, [], streak, [], now, config)).toBe(false);
  });
  test('does not fire when streak < 7', () => {
    const shortStreak: Streak = { ...streak, currentStreak: 5 };
    const now = new Date('2024-01-10T20:30:00');
    expect(shouldSendStreakGuard(habit, [], shortStreak, [], now, config)).toBe(false);
  });
  test('does not fire when already logged', () => {
    const now = new Date('2024-01-10T20:30:00');
    expect(shouldSendStreakGuard(habit, [makeLog('2024-01-10')], streak, [], now, config)).toBe(false);
  });
});

describe('shouldSendSkipCascade', () => {
  test('fires when yesterday was a skip and today not logged', () => {
    const now = new Date('2024-01-10T10:00:00');
    expect(shouldSendSkipCascade(habit, [makeLog('2024-01-09', 'skip')], [], now, config)).toBe(true);
  });
  test('does not fire when yesterday was done', () => {
    const now = new Date('2024-01-10T10:00:00');
    expect(shouldSendSkipCascade(habit, [makeLog('2024-01-09', 'done')], [], now, config)).toBe(false);
  });
  test('does not fire when today already logged', () => {
    const now = new Date('2024-01-10T10:00:00');
    const logs = [makeLog('2024-01-09', 'skip'), makeLog('2024-01-10', 'done')];
    expect(shouldSendSkipCascade(habit, logs, [], now, config)).toBe(false);
  });
});

describe('shouldSendMilestoneApproach', () => {
  test('fires 1 day before milestone (streak at 6, milestone at 7)', () => {
    const s: Streak = { ...streak, currentStreak: 6 };
    const now = new Date('2024-01-10T10:00:00');
    expect(shouldSendMilestoneApproach(habit, [], s, [], now, config)).toBe(true);
  });
  test('does not fire when not 1 day before milestone', () => {
    const s: Streak = { ...streak, currentStreak: 5 };
    const now = new Date('2024-01-10T10:00:00');
    expect(shouldSendMilestoneApproach(habit, [], s, [], now, config)).toBe(false);
  });
  test('does not fire when today already logged', () => {
    const s: Streak = { ...streak, currentStreak: 6 };
    const now = new Date('2024-01-10T10:00:00');
    expect(shouldSendMilestoneApproach(habit, [makeLog('2024-01-10')], s, [], now, config)).toBe(false);
  });
});

describe('createReminder', () => {
  test('creates reminder with correct fields', () => {
    const now = new Date('2024-01-10T09:00:00');
    const r = createReminder('scheduled', habit, now);
    expect(r.habitId).toBe('h1');
    expect(r.type).toBe('scheduled');
    expect(r.dismissed).toBe(false);
    expect(r.message).toContain('Morning run');
  });
});
