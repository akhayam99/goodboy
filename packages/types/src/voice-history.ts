export type VoiceHistorySource = 'voice' | 'typed';

export type VoiceHistoryStatus = 'running' | 'done' | 'failed' | 'cancelled' | 'undone' | 'stopped';

export type VoiceHistoryStepStatus =
  'waiting' | 'needs' | 'running' | 'done' | 'failed' | 'skipped' | 'undone';

export type VoiceHistoryPullRequest = {
  readonly repo: string;
  readonly number: number;
};

export type VoiceHistoryArgValue = string | number | VoiceHistoryPullRequest;

export type VoiceHistoryArgs = { readonly [name: string]: VoiceHistoryArgValue };

export type VoiceHistoryTouched = {
  readonly kind: string;
  readonly id: string;
};

export type VoiceHistoryInverse = {
  readonly commandId: string;
  readonly args: VoiceHistoryArgs;
};

export type VoiceHistoryStep = {
  readonly index: number;
  readonly commandId: string;
  readonly text: string;
  readonly status: VoiceHistoryStepStatus;
  readonly reason: string | null;
  readonly touched: ReadonlyArray<VoiceHistoryTouched>;
  readonly inverse: VoiceHistoryInverse | null;
  readonly restoredText?: string;
  readonly keptNoun?: string;
};

export type VoiceHistoryRecord = {
  readonly id: string;
  readonly said: string;
  readonly language: string | null;
  readonly source: VoiceHistorySource;
  readonly outcome: string;
  readonly status: VoiceHistoryStatus;
  readonly steps: ReadonlyArray<VoiceHistoryStep>;
  readonly createdAt: string;
};
