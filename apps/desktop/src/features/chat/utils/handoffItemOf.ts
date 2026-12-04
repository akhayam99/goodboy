import type { AgentId, TurnEvent } from '@goodboy/types';
import type { TranscriptItem } from './transcript-items';

type HandoffItemParams = {
  readonly event: Extract<TurnEvent, { kind: 'user_text' }>;
  readonly index: number;
  readonly handoffId: AgentId | null;
};

export const handoffItemOf = ({ event, index, handoffId }: HandoffItemParams): TranscriptItem => ({
  kind: 'handoff',
  key: `handoff-${index}`,
  handoffId,
  text: event.text,
  ...(event.attachments != null && event.attachments.length > 0
    ? { attachments: event.attachments }
    : {}),
  ...(event.provider != null && event.provider !== '' ? { provider: event.provider } : {}),
  ...(event.model != null && event.model !== '' ? { model: event.model } : {}),
  at: event.at,
});
