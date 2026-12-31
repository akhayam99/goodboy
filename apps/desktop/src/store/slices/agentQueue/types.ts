import type { AgentId, IsoDateTime, SessionId, TurnProviderOverride } from '@goodboy/types';
import type { StoredAttachment } from '../../../features/attachments/pendingAttachment';

export type { SetFn, GetFn } from '../../slice-types';

export type QueuedAttachment = StoredAttachment;

export type AgentQueuedStatus = 'queued' | 'sending';

export type AgentQueuedTurnInput = Readonly<{
  id: string;
  agentId: AgentId;
  content: string;
  attachments: ReadonlyArray<QueuedAttachment>;
  override: TurnProviderOverride | undefined;
  sourceThreadId?: string;
  ownText?: string;
}>;

export type AgentQueueHold = Readonly<{
  reason: string;
}>;

export type AgentQueuedTurn = AgentQueuedTurnInput &
  Readonly<{
    status: AgentQueuedStatus;
    createdAt: IsoDateTime;
    isDirect?: boolean;
    hold?: AgentQueueHold;
    writtenTexts?: number;
    isTextShown?: boolean;
    isKickoff?: boolean;
    waitingFor?: string | undefined;
  }>;

export type AgentQueueItemParams = Readonly<{
  agentId: AgentId;
  itemId: string;
}>;

export type AgentQueueItemInSessionParams = AgentQueueItemParams &
  Readonly<{
    sessionId: SessionId;
  }>;

export type QueuedTurnDelivery = Readonly<{
  isDelivered: boolean;
  failure: string | null;
  isUnwritten?: boolean;
  isQueued?: boolean;
  isHeld?: boolean;
  isWaitCancelled?: boolean;
}>;
