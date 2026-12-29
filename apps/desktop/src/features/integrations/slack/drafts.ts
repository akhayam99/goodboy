import {
  claimIntegrationDraft,
  discardIntegrationDraft,
  listOpenSlackDrafts,
  listOpenSlackDraftsForSession,
  listUnsettledSlackDrafts,
  reclaimIntegrationDraft,
  settleIntegrationDraft,
} from '@goodboy/db';
import type { IntegrationDraft, SessionId, WorkspaceId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';

type ListParams = {
  readonly workspaceId: WorkspaceId;
  readonly channelId: string;
  readonly threadTs: string;
};

export const loadOpenSlackDrafts = ({
  workspaceId,
  channelId,
  threadTs,
}: ListParams): Promise<ReadonlyArray<IntegrationDraft>> =>
  listOpenSlackDrafts({ db: tauriDatabase, workspaceId, channelId, threadTs });

type SessionParams = {
  readonly sessionId: SessionId;
};

export const loadOpenSlackDraftsForSession = ({
  sessionId,
}: SessionParams): Promise<ReadonlyArray<IntegrationDraft>> =>
  listOpenSlackDraftsForSession({ db: tauriDatabase, sessionId });

export const loadUnsettledSlackDrafts = (): Promise<ReadonlyArray<IntegrationDraft>> =>
  listUnsettledSlackDrafts({ db: tauriDatabase });

type ClaimParams = {
  readonly draft: IntegrationDraft;
  readonly body: string;
  readonly sinceTs: string;
};

export const claimSlackDraft = ({ draft, body, sinceTs }: ClaimParams): Promise<number | null> =>
  claimIntegrationDraft({ db: tauriDatabase, id: draft.id, body, sinceTs });

type DraftParams = {
  readonly draft: IntegrationDraft;
};

export const reclaimSlackDraft = ({ draft }: DraftParams): Promise<number | null> =>
  reclaimIntegrationDraft({
    db: tauriDatabase,
    id: draft.id,
    seenAt: Date.parse(draft.updatedAt),
  });

export const discardSlackDraft = ({ draft }: DraftParams): Promise<boolean> =>
  discardIntegrationDraft({
    db: tauriDatabase,
    id: draft.id,
    seenAt: Date.parse(draft.updatedAt),
  });

type SettleParams = {
  readonly draftId: string;
  readonly claimedAt: number;
  readonly ending: 'sent' | 'refused' | 'unknown';
};

export const settleSlackDraft = ({ draftId, claimedAt, ending }: SettleParams): Promise<boolean> =>
  settleIntegrationDraft({ db: tauriDatabase, id: draftId, claimedAt, ending });
