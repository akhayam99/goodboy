import type { VoiceHistorySource } from '@goodboy/types';

export type LiveStep = {
  readonly cmd: string;
  readonly args?: { readonly [names: string]: string };
};

export type LiveTurn = {
  readonly said: string;
  readonly source: VoiceHistorySource;
  readonly ran?: ReadonlyArray<LiveStep>;
  readonly mayAlso?: ReadonlyArray<string>;
  readonly isQuestion?: boolean;
  readonly canAsk?: boolean;
  readonly picks?: number;
  readonly heard?: string;
  readonly saysAny?: ReadonlyArray<string>;
  readonly isAfterRestart?: boolean;
  readonly isNewTopic?: boolean;
};

export type LiveConversation = {
  readonly id: string;
  readonly lang: string;
  readonly about: string;
  readonly on?: string;
  readonly turns: ReadonlyArray<LiveTurn>;
};

export type LiveRun = {
  readonly id: string;
  readonly args: { readonly [name: string]: string };
};

export type LiveObserved = {
  readonly runs: ReadonlyArray<LiveRun>;
  readonly waiting: ReadonlyArray<string>;
  readonly isQuestionOpen: boolean;
  readonly picked: number | null;
  readonly shown: string;
  readonly answer: string;
  readonly isNewTopic: boolean;
  readonly rowIds: ReadonlyArray<string>;
  readonly trace: string;
  readonly ms: number;
};

export type LiveGrade = {
  readonly problems: ReadonlyArray<string>;
  readonly wrongActions: ReadonlyArray<string>;
};

export type LiveTurnRow = {
  readonly conversationId: string;
  readonly said: string;
  readonly grade: LiveGrade;
  readonly trace: string;
  readonly ms: number;
};
