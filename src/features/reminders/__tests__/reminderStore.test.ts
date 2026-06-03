import { useReminderStore } from '../reminderStore';
import type { Reminder } from '../types';

beforeEach(() => {
  useReminderStore.setState({ reminders: [], config: { quietHoursStart: 22, quietHoursEnd: 7, maxPerDay: 3 }, dailyCounts: {} });
});

function makeReminder(id: string, habitId = 'h1'): Reminder {
  return { id, habitId, habitName: 'run', type: 'scheduled', message: 'test', scheduledFor: '2024-01-10T09:00:00Z', dismissed: false };
}

describe('reminderStore', () => {
  test('addReminder adds to list and increments daily count', () => {
    useReminderStore.getState().addReminder(makeReminder('r1'));
    expect(useReminderStore.getState().reminders).toHaveLength(1);
    expect(useReminderStore.getState().dailyCounts['2024-01-10']).toBe(1);
  });

  test('dismissReminder marks as dismissed', () => {
    useReminderStore.getState().addReminder(makeReminder('r1'));
    useReminderStore.getState().dismissReminder('r1');
    expect(useReminderStore.getState().reminders[0].dismissed).toBe(true);
  });

  test('dismissByHabit dismisses all undismissed reminders for that habit', () => {
    useReminderStore.getState().addReminder(makeReminder('r1', 'h1'));
    useReminderStore.getState().addReminder(makeReminder('r2', 'h1'));
    useReminderStore.getState().addReminder(makeReminder('r3', 'h2'));
    useReminderStore.getState().dismissByHabit('h1');
    const reminders = useReminderStore.getState().reminders;
    expect(reminders.find(r => r.id === 'r1')?.dismissed).toBe(true);
    expect(reminders.find(r => r.id === 'r2')?.dismissed).toBe(true);
    expect(reminders.find(r => r.id === 'r3')?.dismissed).toBe(false);
  });

  test('markSpoken sets spokenAt timestamp', () => {
    useReminderStore.getState().addReminder(makeReminder('r1'));
    useReminderStore.getState().markSpoken('r1');
    expect(useReminderStore.getState().reminders[0].spokenAt).toBeTruthy();
  });

  test('updateConfig merges new config', () => {
    useReminderStore.getState().updateConfig({ maxPerDay: 5 });
    expect(useReminderStore.getState().config.maxPerDay).toBe(5);
    expect(useReminderStore.getState().config.quietHoursStart).toBe(22);
  });
});
