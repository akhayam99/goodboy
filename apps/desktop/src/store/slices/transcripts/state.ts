import type { TurnEvent, Message } from '@goodboy/types';

export type TranscriptGap = 'unread' | 'reading' | 'failed';

export type TranscriptsState = {
  readonly transcripts: Readonly<Record<string, ReadonlyArray<TurnEvent>>>;
  readonly transcriptGaps: Readonly<Record<string, TranscriptGap | undefined>>;
  readonly messages: Readonly<Record<string, ReadonlyArray<Message>>>;
  readonly unknownPayloadCounts: Readonly<Record<string, number>>;
};

export const transcriptsInitialState: TranscriptsState = {
  transcripts: {},
  transcriptGaps: {},
  messages: {},
  unknownPayloadCounts: {},
};
