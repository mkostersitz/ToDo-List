import type { Reminder, ReminderConfig, ReminderType } from './types';
import { DEFAULT_CONFIG } from './types';
import type { Habit, HabitLog, Streak } from '../../shared/types';

function uuid(): string { return Math.random().toString(36).slice(2) + Date.now().toString(36); }

function todayStr(now: Date): string { return now.toISOString().slice(0, 10); }

/**
 * Check if current time is within quiet hours.
 * Handles overnight ranges (e.g., 22:00–07:00).
 */
export function isQuietHours(now: Date, config: ReminderConfig = DEFAULT_CONFIG): boolean {
  const hour = now.getHours();
  const { quietHoursStart, quietHoursEnd } = config;

  if (quietHoursStart > quietHoursEnd) {
    // Overnight: quiet from start until midnight AND from midnight until end
    return hour >= quietHoursStart || hour < quietHoursEnd;
  }
  // Same-day range
  return hour >= quietHoursStart && hour < quietHoursEnd;
}

/**
 * Check if a habit already has a reminder sent today.
 */
export function habitHasReminderToday(
  habitId: string,
  reminders: Reminder[],
  now: Date
): boolean {
  const today = todayStr(now);
  return reminders.some(
    r => r.habitId === habitId &&
    r.scheduledFor.startsWith(today) &&
    !r.dismissed
  );
}

/**
 * Check if the daily cap has been reached.
 */
export function isDailyCapReached(
  reminders: Reminder[],
  now: Date,
  config: ReminderConfig = DEFAULT_CONFIG
): boolean {
  const today = todayStr(now);
  const todayCount = reminders.filter(
    r => r.scheduledFor.startsWith(today) && !r.dismissed
  ).length;
  return todayCount >= config.maxPerDay;
}

/**
 * Build a reminder message for a given type.
 */
export function buildReminderMessage(type: ReminderType, habitName: string, streakDays?: number, milestone?: number): string {
  switch (type) {
    case 'scheduled':
      return `Time for ${habitName}. Ready?`;
    case 'at-risk':
      return `${habitName} is still open for today.`;
    case 'streak-guard':
      return `Your ${streakDays}-day streak is on the line.`;
    case 'skip-cascade':
      return `Yesterday was a skip — want to make today count?`;
    case 'milestone-approach':
      return `One more ${habitName} and you hit ${milestone} days.`;
  }
}

/**
 * Evaluate whether a scheduled reminder should fire.
 */
export function shouldSendScheduled(
  habit: Habit,
  logs: HabitLog[],
  reminders: Reminder[],
  now: Date,
  config: ReminderConfig = DEFAULT_CONFIG
): boolean {
  if (!habit.reminderTime) return false;
  if (isQuietHours(now, config)) return false;
  if (isDailyCapReached(reminders, now, config)) return false;
  if (habitHasReminderToday(habit.id, reminders, now)) return false;

  const [hours, minutes] = habit.reminderTime.split(':').map(Number);
  const reminderTime = new Date(now);
  reminderTime.setHours(hours, minutes, 0, 0);

  if (now < reminderTime) return false;

  // Not yet logged today
  const today = todayStr(now);
  return !logs.some(l => l.habitId === habit.id && l.date === today);
}

/**
 * Evaluate whether an at-risk reminder should fire.
 */
export function shouldSendAtRisk(
  habit: Habit,
  logs: HabitLog[],
  streak: Streak | null,
  reminders: Reminder[],
  now: Date,
  config: ReminderConfig = DEFAULT_CONFIG
): boolean {
  if (!streak || streak.currentStreak === 0) return false;
  if (isQuietHours(now, config)) return false;
  if (isDailyCapReached(reminders, now, config)) return false;
  if (habitHasReminderToday(habit.id, reminders, now)) return false;
  if (!habit.reminderTime) return false;

  return shouldSendScheduled(habit, logs, reminders, now, config);
}

/**
 * Evaluate whether a streak-guard reminder should fire (streak ≥7, unlogged by 20:00).
 */
export function shouldSendStreakGuard(
  habit: Habit,
  logs: HabitLog[],
  streak: Streak | null,
  reminders: Reminder[],
  now: Date,
  config: ReminderConfig = DEFAULT_CONFIG
): boolean {
  if (!streak || streak.currentStreak < 7) return false;
  if (now.getHours() < 20) return false;
  if (isQuietHours(now, config)) return false;
  if (isDailyCapReached(reminders, now, config)) return false;
  if (habitHasReminderToday(habit.id, reminders, now)) return false;

  const today = todayStr(now);
  return !logs.some(l => l.habitId === habit.id && l.date === today);
}

/**
 * Evaluate whether a skip-cascade reminder should fire.
 * Fires when yesterday was a skip.
 */
export function shouldSendSkipCascade(
  habit: Habit,
  logs: HabitLog[],
  reminders: Reminder[],
  now: Date,
  config: ReminderConfig = DEFAULT_CONFIG
): boolean {
  if (isQuietHours(now, config)) return false;
  if (isDailyCapReached(reminders, now, config)) return false;
  if (habitHasReminderToday(habit.id, reminders, now)) return false;

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = yesterday.toISOString().slice(0, 10);
  const today = todayStr(now);

  const yesterdayLog = logs.find(l => l.habitId === habit.id && l.date === yesterdayStr);
  const todayLog = logs.find(l => l.habitId === habit.id && l.date === today);

  return yesterdayLog?.status === 'skip' && !todayLog;
}

/**
 * Evaluate whether a milestone-approach reminder should fire.
 * 1 day before a streak milestone.
 */
export function shouldSendMilestoneApproach(
  habit: Habit,
  logs: HabitLog[],
  streak: Streak | null,
  reminders: Reminder[],
  now: Date,
  config: ReminderConfig = DEFAULT_CONFIG
): boolean {
  if (!streak) return false;
  if (isQuietHours(now, config)) return false;
  if (isDailyCapReached(reminders, now, config)) return false;
  if (habitHasReminderToday(habit.id, reminders, now)) return false;

  const MILESTONES = [3, 7, 14, 21, 30, 60, 90, 180, 365];
  const nextMilestone = MILESTONES.find(m => m === streak.currentStreak + 1);
  if (!nextMilestone) return false;

  const today = todayStr(now);
  return !logs.some(l => l.habitId === habit.id && l.date === today);
}

/**
 * Create a reminder object (does not schedule it — that's done by the store via expo-notifications).
 */
export function createReminder(
  type: ReminderType,
  habit: Habit,
  now: Date,
  extras: { streakDays?: number; milestone?: number } = {}
): Reminder {
  return {
    id: uuid(),
    habitId: habit.id,
    habitName: habit.name,
    type,
    message: buildReminderMessage(type, habit.name, extras.streakDays, extras.milestone),
    scheduledFor: now.toISOString(),
    dismissed: false,
  };
}
