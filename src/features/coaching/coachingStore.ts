import { create } from 'zustand';
import type { CoachingOutput, PatternType } from './types';

interface CoachingState {
  output: CoachingOutput | null;
  dismissed: PatternType[];
  dismissPattern: (pattern: PatternType) => void;
  setOutput: (output: CoachingOutput) => void;
  clearOutput: () => void;
}

export const useCoachingStore = create<CoachingState>((set, _get) => ({
  output: null,
  dismissed: [],

  dismissPattern: (pattern) => {
    set(state => ({ dismissed: [...new Set([...state.dismissed, pattern])] }));
  },

  setOutput: (output) => set({ output }),
  clearOutput: () => set({ output: null }),
}));
