import type { LoopOutcome } from './loopEvalTypes';

export type EvalArg =
  string | number | boolean | { readonly spoken: string } | { readonly from: string };

export type EvalStep = {
  readonly cmd: string;
  readonly args?: { readonly [name: string]: EvalArg };
};

export type EvalCase = {
  readonly id: string;
  readonly lang: string;
  readonly on: string;
  readonly said: string;
  readonly plan: ReadonlyArray<EvalStep>;
  readonly expect?: string;
  readonly intake?: string;
  readonly risk?: string;
  readonly after?: string;
  readonly resolves?: { readonly [name: string]: string };
  readonly candidates?: ReadonlyArray<string>;
  readonly why?: string;
  readonly isCore?: boolean;
  readonly isSpoken?: boolean;
  readonly isHeld?: boolean;
  readonly outcomes?: ReadonlyArray<LoopOutcome>;
  readonly reads?: {
    readonly max?: number;
    readonly isUntrustedOk?: boolean;
    readonly tools?: ReadonlyArray<string>;
  };
  readonly says?: ReadonlyArray<string>;
  readonly isRowSaid?: boolean;
  readonly opens?: string;
};

export type EvalTurn = {
  readonly said: string;
  readonly plan: ReadonlyArray<EvalStep>;
  readonly expect?: string;
  readonly risk?: string;
  readonly isSpoken?: boolean;
  readonly resolves?: { readonly [name: string]: string };
  readonly fromEarlier?: ReadonlyArray<string>;
  readonly idleMinutesBefore?: number;
  readonly about?: {
    readonly session?: string;
    readonly sessions?: ReadonlyArray<string>;
    readonly pullRequest?: string;
  };
};

export type EvalConversation = {
  readonly id: string;
  readonly lang: string;
  readonly on: string;
  readonly turns: ReadonlyArray<EvalTurn>;
};

export type EvalSession = {
  readonly ref: string;
  readonly title: string;
  readonly [key: string]: unknown;
};

export type EvalAgent = {
  readonly ref: string;
  readonly session: string;
  readonly role: string;
};

export type EvalFile = {
  readonly fixture: {
    readonly sessions: ReadonlyArray<EvalSession>;
    readonly agents: ReadonlyArray<EvalAgent>;
  };
  readonly cases: ReadonlyArray<EvalCase>;
  readonly followup: ReadonlyArray<EvalConversation>;
};
