import type { AgentId, TurnEvent } from '@goodboy/types';
import type { TranscriptItem } from './transcript-items';

type HandoffItemParams = {
  readonly event: Extract<TurnEvent, { kind: 'user_text' }>;
  readonly stamp: string;
  readonly handoffId: AgentId | null;
};

export const handoffItemOf = ({ event, stamp, handoffId }: HandoffItemParams): TranscriptItem => ({
  kind: 'handoff',
  key: `handoff-${stamp}`,
  handoffId,
  text: event.text,
  ...(event.attachments != null && event.attachments.length > 0
    ? { attachments: event.attachments }
    : {}),
  ...(event.provider != null ? { provider: event.provider } : {}),
  ...(event.model != null && event.model !== '' ? { model: event.model } : {}),
  at: event.at,
});
