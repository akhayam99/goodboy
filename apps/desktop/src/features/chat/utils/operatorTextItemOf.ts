import type { TurnEvent } from '@goodboy/types';
import type { TranscriptItem } from './transcript-items';

type OperatorTextItemParams = {
  readonly event: Extract<TurnEvent, { kind: 'operator_text' }>;
  readonly index: number;
};

export const operatorTextItemOf = ({ event, index }: OperatorTextItemParams): TranscriptItem => ({
  kind: 'user_text',
  key: `user-${index}`,
  text: event.text,
  ...(event.attachments !== undefined &&
    event.attachments.length > 0 && { attachments: event.attachments }),
  isOperatorEcho: true,
  ...(event.outboxId !== undefined && { outboxId: event.outboxId }),
  at: event.at,
});
