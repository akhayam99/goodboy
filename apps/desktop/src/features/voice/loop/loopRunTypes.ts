import type { VoiceTurnAnswer } from '@goodboy/core/voice';
import type { VoiceFocusRef, VoiceHistoryStatus, VoiceTurnItem } from '@goodboy/types';
import type { PlanInputStep } from '../../commands/plan';

export type EndParams = {
  readonly status: 'done' | 'failed' | 'waiting';
  readonly text: string | null;
  readonly outcome: string;
  readonly headline: string;
  readonly refs?: ReadonlyArray<VoiceFocusRef>;
  readonly asked?: AskedParams;
};

export type ItemsParams = {
  readonly items: ReadonlyArray<VoiceTurnItem>;
};

export type CallsParams = {
  readonly answer: Extract<VoiceTurnAnswer, { kind: 'calls' }>;
};

export type AnswerParams = {
  readonly answer: VoiceTurnAnswer;
};

export type StartParams = {
  readonly steps: ReadonlyArray<PlanInputStep>;
};

export type SettledParams = {
  readonly settledPlanId: string;
};

export type SaveParams = {
  readonly status: VoiceHistoryStatus;
  readonly outcome: string | null;
};

export type AskedParams = {
  readonly question: string;
  readonly options: ReadonlyArray<string>;
};
