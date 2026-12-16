export type VoiceFocusRef = {
  readonly kind: string;
  readonly id: string;
  readonly label: string;
};

export type VoiceTurn = {
  readonly id: string;
  readonly said: string;
  readonly headline: string;
  readonly outcome: string;
  readonly at: string;
};

export type VoiceThreadRecord = {
  readonly id: string;
  readonly workspaceId: string;
  readonly startedAt: string;
  readonly lastAt: string;
  readonly summary: string;
  readonly focus: ReadonlyArray<VoiceFocusRef>;
  readonly turns: ReadonlyArray<VoiceTurn>;
};
