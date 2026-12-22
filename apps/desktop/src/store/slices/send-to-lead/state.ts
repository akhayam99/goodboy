import type { AgentId, AutoTreeId, MountId, SessionId, TurnProviderOverride } from '@goodboy/types';
import type { StoredAttachment } from '../../../features/attachments/pendingAttachment';

export type SentToLeadPhase = 'sending' | 'sent' | 'waiting' | 'failed' | 'stopped';

export type SentToLeadTarget = Readonly<{
  treeId: AutoTreeId | null;
  rootAgentId: AgentId | null;
  sessionId: SessionId;
  title: string;
}>;

export type SentToLead = Readonly<{
  key: string;
  sessionId: SessionId;
  target: SentToLeadTarget;
  isNew: boolean;
  isCancelled: boolean;
  messageId: string;
  text: string;
  note: string;
  threadId: string | null;
  mountId: MountId | null;
  branch: string | null;
  handedMountIds?: ReadonlyArray<MountId>;
  attachments?: ReadonlyArray<StoredAttachment>;
  override?: TurnProviderOverride;
  phase: SentToLeadPhase;
  failure: string | null;
}>;

export type SendToLeadState = {
  readonly sentToLead: Readonly<Record<string, SentToLead>>;
};

export const sendToLeadInitialState: SendToLeadState = {
  sentToLead: {},
};
