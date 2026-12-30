import { create } from 'zustand';

type SimulationStatus =
  | 'idle'
  | 'initializing'
  | 'running'
  | 'paused'
  | 'completed'
  | 'error';

type AnalysisType = 'transient' | 'ac' | 'dc' | 'op';

interface SimulationState {
  status: SimulationStatus;
  analysis: AnalysisType;
  simulationTime: number;
  error: string | null;

  setStatus: (status: SimulationStatus) => void;
  setAnalysis: (analysis: AnalysisType) => void;
  setSimulationTime: (time: number) => void;
  setError: (error: string | null) => void;
  reset: () => void;
}

export const useSimulationStore = create<SimulationState>((set) => ({
  status: 'idle',
  analysis: 'transient',
  simulationTime: 0,
  error: null,

  setStatus: (status) => set({ status }),

  setAnalysis: (analysis) => set({ analysis }),

  setSimulationTime: (time) =>
    set({ simulationTime: time }),

  setError: (error) =>
    set({ error, status: error ? 'error' : 'idle' }),

  reset: () =>
    set({
      status: 'idle',
      simulationTime: 0,
      error: null,
    }),
}));