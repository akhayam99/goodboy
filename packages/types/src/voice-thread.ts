import type {
  VoiceHistoryArgs,
  VoiceHistoryInverse,
  VoiceHistorySource,
  VoiceHistoryStatus,
  VoiceHistoryStep,
} from './voice-history';

export type VoiceFocusRef = {
  readonly kind: string;
  readonly id: string;
  readonly label: string;
  readonly listAt?: number;
};

export type VoiceTurnAsked = {
  readonly question: string;
  readonly options: ReadonlyArray<string>;
  readonly picked: string | null;
};

export type VoiceTurn = {
  readonly id: string;
  readonly said: string;
  readonly headline: string;
  readonly outcome: string;
  readonly at: string;
  readonly steps?: ReadonlyArray<string>;
  readonly reads?: ReadonlyArray<string>;
  readonly answer?: string;
  readonly asked?: VoiceTurnAsked;
  readonly isTainted?: boolean;
  readonly rows?: ReadonlyArray<VoiceFocusRef>;
  readonly tools?: ReadonlyArray<string>;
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

export type VoiceTurnItem =
  | {
      readonly kind: 'read';
      readonly tool: string;
      readonly label: string;
      readonly concluded: string;
      readonly isUntrusted: boolean;
    }
  | { readonly kind: 'action'; readonly stepIndex: number }
  | {
      readonly kind: 'choice';
      readonly question: string;
      readonly options: ReadonlyArray<string>;
      readonly picked: number | null;
      readonly askedAt?: number;
      readonly steps?: ReadonlyArray<VoiceHistoryInverse | null>;
    }
  | {
      readonly kind: 'answer';
      readonly markdown: string;
      readonly refs: ReadonlyArray<VoiceFocusRef>;
      readonly asOf: string | null;
    }
  | { readonly kind: 'end'; readonly text: string; readonly isStopped?: true }
  | { readonly kind: 'heard'; readonly raw: string }
  | { readonly kind: 'standIn'; readonly text: string }
  | {
      readonly kind: 'consent';
      readonly read: string;
      readonly providers: ReadonlyArray<string>;
      readonly isOpenMic?: boolean;
    }
  | { readonly kind: 'reportOffer'; readonly meetingId: string };

export type VoiceTurnOrigin = 'user' | 'watch';

export type VoiceTurnPlace = {
  readonly label: string;
  readonly refs: ReadonlyArray<VoiceFocusRef>;
};

export type VoiceTurnRecord = {
  readonly id: string;
  readonly threadId: string | null;
  readonly workspaceId: string | null;
  readonly origin: VoiceTurnOrigin;
  readonly source: VoiceHistorySource;
  readonly said: string;
  readonly languages: ReadonlyArray<string>;
  readonly place: VoiceTurnPlace;
  readonly status: VoiceHistoryStatus;
  readonly outcome: string;
  readonly isTainted: boolean;
  readonly steps: ReadonlyArray<VoiceHistoryStep>;
  readonly items: ReadonlyArray<VoiceTurnItem>;
  readonly createdAt: string;
};

export type VoiceWatchState = 'waiting' | 'fired' | 'stopped' | 'expired';

export type VoiceWatchCondition = {
  readonly kind: string;
  readonly ref: VoiceFocusRef;
  readonly expectedSha: string | null;
};

export type VoiceWatchThen = {
  readonly commandId: string;
  readonly args: VoiceHistoryArgs;
};

export type VoiceWatchRecord = {
  readonly id: string;
  readonly turnId: string;
  readonly workspaceId: string;
  readonly condition: VoiceWatchCondition;
  readonly thenStep: VoiceWatchThen | null;
  readonly state: VoiceWatchState;
  readonly expiresAt: string;
  readonly createdAt: string;
};
