import { useCoachingStore } from '../coachingStore';

beforeEach(() => {
  useCoachingStore.setState({ output: null, dismissed: [] });
});

describe('coachingStore', () => {
  test('dismissPattern adds to dismissed list', () => {
    useCoachingStore.getState().dismissPattern('day-of-week');
    expect(useCoachingStore.getState().dismissed).toContain('day-of-week');
  });

  test('dismissPattern deduplicates', () => {
    useCoachingStore.getState().dismissPattern('skip-cascade');
    useCoachingStore.getState().dismissPattern('skip-cascade');
    expect(useCoachingStore.getState().dismissed.filter(d => d === 'skip-cascade')).toHaveLength(1);
  });

  test('setOutput stores output', () => {
    const output = { insight: null, trustWeek: 1, dataWeeks: 1, dismissed: [] };
    useCoachingStore.getState().setOutput(output);
    expect(useCoachingStore.getState().output).toEqual(output);
  });

  test('clearOutput resets to null', () => {
    useCoachingStore.getState().setOutput({ insight: null, trustWeek: 2, dataWeeks: 2, dismissed: [] });
    useCoachingStore.getState().clearOutput();
    expect(useCoachingStore.getState().output).toBeNull();
  });
});
