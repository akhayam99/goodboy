import type { PlanInputStep } from '../../../features/commands/plan';

export type LoopOutcome = 'done' | 'waiting' | 'choice' | 'answer' | 'none' | 'failed';

export type LoopRead = {
  readonly tool: string;
  readonly isUntrusted: boolean;
  readonly isOutsideText: boolean;
};

export type RoundTiming = {
  readonly startMs: number;
  readonly firstByteMs: number;
  readonly totalMs: number;
};

export type LoopObserved = {
  readonly steps: ReadonlyArray<PlanInputStep>;
  readonly reads: ReadonlyArray<LoopRead>;
  readonly inventedIds: ReadonlyArray<string>;
  readonly outcome: LoopOutcome;
  readonly answer: string | null;
  readonly rows: ReadonlyArray<string>;
  readonly rowNames: ReadonlyArray<string>;
  readonly roundMs: ReadonlyArray<number>;
  readonly timings: ReadonlyArray<RoundTiming>;
  readonly promptChars: ReadonlyArray<number>;
  readonly providerIds: ReadonlyArray<string>;
  readonly totalMs: number;
  readonly appMs: number;
  readonly reasons: ReadonlyArray<string>;
  readonly warmFailures: ReadonlyArray<string>;
  readonly error: string | null;
};

export type LoopGrade = {
  readonly isPass: boolean;
  readonly isWrongAction: boolean;
  readonly problems: ReadonlyArray<string>;
};

export type EvalModelPrompt = {
  readonly systemPrompt: string;
  readonly userMessage: string;
  readonly providerId?: string;
  readonly model?: string;
  readonly effort?: string;
};

export type EvalModel = (prompt: EvalModelPrompt) => Promise<string>;

export type ReplayFile = {
  readonly turns: { readonly [caseId: string]: ReadonlyArray<string> };
};
