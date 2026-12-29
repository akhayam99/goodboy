import type { StepCounts } from '../../../../auto/chat/stepCountParts';
import type { TraceProgressState } from '../../../../auto/chat/trace/traceProgressStateOf';

export type RunStepRow = Readonly<{
  name: string;
  state: TraceProgressState;
}>;

export type RunSteps = Readonly<{
  heading: 'Plan' | 'Usual steps';
  counts: StepCounts;
  rows: ReadonlyArray<RunStepRow>;
  notes: ReadonlyArray<string>;
}>;
