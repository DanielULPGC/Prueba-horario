import { AppState, GenerationOptions, SolverProgress } from '../types/schedule';
import { generateAutomatedSchedule, SolverResult } from './schedulerSolver';

export interface SolverWorkerRequest {
  state: AppState;
  options: GenerationOptions;
}

export type SolverWorkerResponse =
  | { type: 'progress'; progress: SolverProgress }
  | { type: 'result'; result: SolverResult }
  | { type: 'error'; error: string };

self.onmessage = (event: MessageEvent<SolverWorkerRequest>) => {
  try {
    const { state, options } = event.data;
    const result = generateAutomatedSchedule(state, options, (progress) => {
      const msg: SolverWorkerResponse = { type: 'progress', progress };
      self.postMessage(msg);
    });
    const doneMsg: SolverWorkerResponse = { type: 'result', result };
    self.postMessage(doneMsg);
  } catch (err) {
    const errMsg: SolverWorkerResponse = {
      type: 'error',
      error: err instanceof Error ? err.message : 'Error inesperado en el motor de optimización.',
    };
    self.postMessage(errMsg);
  }
};
