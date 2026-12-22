export type WarmStarted = {
  readonly processId: string;
};

export type WarmReply = {
  readonly outcome: 'answered' | 'timedOut' | 'closed';
  readonly text: string;
  readonly isError: boolean;
  readonly firstByteMs: number;
  readonly totalMs: number;
};

export type WarmTiming = {
  readonly route: 'warm' | 'oneShot';
  readonly startMs: number;
  readonly firstByteMs: number;
  readonly totalMs: number;
};
