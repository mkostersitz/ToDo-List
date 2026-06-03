import { create } from 'zustand';
import type { Reminder, ReminderConfig, ReminderState } from './types';
import { DEFAULT_CONFIG } from './types';

interface ReminderActions {
  addReminder: (reminder: Reminder) => void;
  dismissReminder: (id: string) => void;
  dismissByHabit: (habitId: string) => void;
  markSpoken: (id: string) => void;
  updateConfig: (config: Partial<ReminderConfig>) => void;
  clearToday: () => void;
}

export const useReminderStore = create<ReminderState & ReminderActions>((set) => ({
  reminders: [],
  config: DEFAULT_CONFIG,
  dailyCounts: {},

  addReminder: (reminder) => {
    const today = reminder.scheduledFor.slice(0, 10);
    set(state => ({
      reminders: [...state.reminders, reminder],
      dailyCounts: {
        ...state.dailyCounts,
        [today]: (state.dailyCounts[today] ?? 0) + 1,
      },
    }));
  },

  dismissReminder: (id) => {
    set(state => ({
      reminders: state.reminders.map(r => r.id === id ? { ...r, dismissed: true } : r),
    }));
  },

  dismissByHabit: (habitId) => {
    set(state => ({
      reminders: state.reminders.map(r =>
        r.habitId === habitId && !r.dismissed ? { ...r, dismissed: true } : r
      ),
    }));
  },

  markSpoken: (id) => {
    set(state => ({
      reminders: state.reminders.map(r =>
        r.id === id ? { ...r, spokenAt: new Date().toISOString() } : r
      ),
    }));
  },

  updateConfig: (config) => {
    set(state => ({ config: { ...state.config, ...config } }));
  },

  clearToday: () => {
    const today = new Date().toISOString().slice(0, 10);
    set(state => ({
      reminders: state.reminders.filter(r => !r.scheduledFor.startsWith(today)),
      dailyCounts: { ...state.dailyCounts, [today]: 0 },
    }));
  },
}));
