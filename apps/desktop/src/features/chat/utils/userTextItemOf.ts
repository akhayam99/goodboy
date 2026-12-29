import { quotedWordsOf } from '@goodboy/core/quotedWordsOf';
import type { TurnEvent } from '@goodboy/types';
import type { TranscriptItem } from './transcript-items';

type UserTextItemParams = {
  readonly event: Extract<TurnEvent, { kind: 'user_text' }>;
  readonly stamp: string;
};

export const userTextItemOf = ({ event, stamp }: UserTextItemParams): TranscriptItem => ({
  kind: 'user_text',
  key: `user-${stamp}`,
  text: quotedWordsOf({ text: event.text }),
  ...(event.attachments != null && event.attachments.length > 0
    ? { attachments: event.attachments }
    : {}),
  ...(event.provider != null ? { provider: event.provider } : {}),
  ...(event.model != null && event.model !== '' ? { model: event.model } : {}),
  ...(event.sentVia != null ? { sentVia: event.sentVia } : {}),
  at: event.at,
});
