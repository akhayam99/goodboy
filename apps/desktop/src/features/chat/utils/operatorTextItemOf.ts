import { quotedWordsOf } from '@goodboy/core/quotedWordsOf';
import type { TurnEvent } from '@goodboy/types';
import type { TranscriptItem } from './transcript-items';

type OperatorTextItemParams = {
  readonly event: Extract<TurnEvent, { kind: 'operator_text' }>;
  readonly stamp: string;
};

export const operatorTextItemOf = ({ event, stamp }: OperatorTextItemParams): TranscriptItem => ({
  kind: 'user_text',
  key: `operator-${stamp}`,
  text: quotedWordsOf({ text: event.text }),
  ...(event.attachments !== undefined &&
    event.attachments.length > 0 && { attachments: event.attachments }),
  isOperatorEcho: true,
  ...(event.outboxId !== undefined && { outboxId: event.outboxId }),
  at: event.at,
});
