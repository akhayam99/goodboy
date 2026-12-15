import type { PlanInputStep } from '../../../features/commands/plan';
import type { VoicePorts } from '../../../features/commands/voicePorts';

export type { GetFn, SetFn } from '../../slice-types';

export type StartPlanParams = {
  readonly planId: string;
  readonly utterance: string;
  readonly steps: ReadonlyArray<PlanInputStep>;
  readonly ports: VoicePorts;
};

export type StepTargetParams = {
  readonly planId: string;
  readonly stepIndex: number;
};

export type PickCandidateParams = StepTargetParams & {
  readonly candidateIndex: number;
};

export type CancelPlanParams = {
  readonly planId: string;
};

export type UndoHistoryEntryParams = {
  readonly entryId: string;
};
