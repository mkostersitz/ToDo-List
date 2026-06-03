export type ReminderType = 'scheduled' | 'at-risk' | 'streak-guard' | 'skip-cascade' | 'milestone-approach';

export interface ReminderConfig {
  quietHoursStart: number; // hour 0-23, default 22
  quietHoursEnd: number;   // hour 0-23, default 7
  maxPerDay: number;        // default 3
}

export interface Reminder {
  id: string;
  habitId: string;
  habitName: string;
  type: ReminderType;
  message: string;
  scheduledFor: string; // ISO timestamp
  dismissed: boolean;
  spokenAt?: string;   // ISO timestamp when spoken
}

export interface ReminderState {
  reminders: Reminder[];
  config: ReminderConfig;
  dailyCounts: Record<string, number>; // date → count of reminders sent
}

export const DEFAULT_CONFIG: ReminderConfig = {
  quietHoursStart: 22,
  quietHoursEnd: 7,
  maxPerDay: 3,
};
