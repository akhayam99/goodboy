import type {
  IntegrationDraft,
  IntegrationDraftId,
  IntegrationDraftStatus,
  IsoDateTime,
  SessionId,
  WorkspaceId,
} from '@goodboy/types';
import type { Database } from '../client';
import { isJsonRecord, parseJsonColumn } from '../shared/parseJsonColumn';

type Row = {
  readonly id: string;
  readonly workspace_id: string;
  readonly session_id: string;
  readonly provider: string;
  readonly verb: string;
  readonly target_json: string;
  readonly body: string;
  readonly status: string;
  readonly created_at: number;
  readonly updated_at: number;
  readonly decided_at: number | null;
};

const isStringRecord = (value: unknown): value is Record<string, string> =>
  isJsonRecord(value) && Object.values(value).every((entry) => typeof entry === 'string');

const toIntegrationDraft = (row: Row): IntegrationDraft => ({
  id: row.id as IntegrationDraftId,
  workspaceId: row.workspace_id as WorkspaceId,
  sessionId: row.session_id as SessionId,
  provider: 'slack',
  verb: row.verb,
  target: parseJsonColumn({ value: row.target_json, isValid: isStringRecord, fallback: {} }),
  body: row.body,
  status: row.status as IntegrationDraftStatus,
  createdAt: new Date(row.created_at).toISOString() as IsoDateTime,
  updatedAt: new Date(row.updated_at).toISOString() as IsoDateTime,
  decidedAt:
    row.decided_at === null ? null : (new Date(row.decided_at).toISOString() as IsoDateTime),
});

const IS_OPEN = `(status = 'pending'
          OR (status = 'sent' AND decided_at IS NOT NULL
              AND json_extract(target_json, '$.sinceTs') IS NOT NULL))`;

type ListOpenSlackDraftsParams = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
  readonly channelId: string;
  readonly threadTs: string;
};

export const listOpenSlackDrafts = async ({
  db,
  workspaceId,
  channelId,
  threadTs,
}: ListOpenSlackDraftsParams): Promise<ReadonlyArray<IntegrationDraft>> => {
  const rows = await db.select<Row>(
    `SELECT * FROM integration_drafts
      WHERE workspace_id = ? AND provider = 'slack' AND ${IS_OPEN}
        AND json_extract(target_json, '$.channelId') = ?
        AND json_extract(target_json, '$.threadTs') = ?
      ORDER BY created_at ASC`,
    [workspaceId, channelId, threadTs],
  );
  return rows.map(toIntegrationDraft);
};

type ListOpenSlackDraftsForSessionParams = {
  readonly db: Database;
  readonly sessionId: SessionId;
};

export const listOpenSlackDraftsForSession = async ({
  db,
  sessionId,
}: ListOpenSlackDraftsForSessionParams): Promise<ReadonlyArray<IntegrationDraft>> => {
  const rows = await db.select<Row>(
    `SELECT * FROM integration_drafts
      WHERE session_id = ? AND provider = 'slack' AND ${IS_OPEN}
      ORDER BY created_at ASC`,
    [sessionId],
  );
  return rows.map(toIntegrationDraft);
};

type ListPendingIntegrationDraftsForWorkspaceParams = {
  readonly db: Database;
  readonly workspaceId: WorkspaceId;
};

export const listPendingIntegrationDraftsForWorkspace = async ({
  db,
  workspaceId,
}: ListPendingIntegrationDraftsForWorkspaceParams): Promise<ReadonlyArray<IntegrationDraft>> => {
  const rows = await db.select<Row>(
    `SELECT * FROM integration_drafts
      WHERE workspace_id = ? AND status = 'pending'
      ORDER BY created_at ASC`,
    [workspaceId],
  );
  return rows.map(toIntegrationDraft);
};

type ListUnsettledSlackDraftsParams = {
  readonly db: Database;
};

export const listUnsettledSlackDrafts = async ({
  db,
}: ListUnsettledSlackDraftsParams): Promise<ReadonlyArray<IntegrationDraft>> => {
  const rows = await db.select<Row>(
    `SELECT * FROM integration_drafts
      WHERE provider = 'slack' AND status = 'sent' AND decided_at IS NULL
        AND json_extract(target_json, '$.sinceTs') IS NOT NULL
      ORDER BY updated_at ASC`,
  );
  return rows.map(toIntegrationDraft);
};

type ClaimIntegrationDraftParams = {
  readonly db: Database;
  readonly id: string;
  readonly body: string;
  readonly sinceTs: string;
};

export const claimIntegrationDraft = async ({
  db,
  id,
  body,
  sinceTs,
}: ClaimIntegrationDraftParams): Promise<number | null> => {
  const now = Date.now();
  const result = await db.execute(
    `UPDATE integration_drafts
        SET status = 'sent', body = ?, updated_at = ?, decided_at = NULL,
            target_json = json_set(target_json, '$.sinceTs', ?)
      WHERE id = ? AND status = 'pending'`,
    [body, now, sinceTs, id],
  );
  return result.rowsAffected > 0 ? now : null;
};

type ReclaimIntegrationDraftParams = {
  readonly db: Database;
  readonly id: string;
  readonly seenAt: number;
};

export const reclaimIntegrationDraft = async ({
  db,
  id,
  seenAt,
}: ReclaimIntegrationDraftParams): Promise<number | null> => {
  const now = Date.now();
  const result = await db.execute(
    `UPDATE integration_drafts
        SET updated_at = ?, decided_at = NULL
      WHERE id = ? AND status = 'sent' AND decided_at IS NOT NULL AND updated_at = ?
        AND json_extract(target_json, '$.sinceTs') IS NOT NULL`,
    [now, id, seenAt],
  );
  return result.rowsAffected > 0 ? now : null;
};

type SettleIntegrationDraftParams = {
  readonly db: Database;
  readonly id: string;
  readonly claimedAt: number;
  readonly ending: 'sent' | 'refused' | 'unknown';
};

export const settleIntegrationDraft = async ({
  db,
  id,
  claimedAt,
  ending,
}: SettleIntegrationDraftParams): Promise<boolean> => {
  const now = Date.now();
  if (ending === 'sent') {
    const result = await db.execute(
      `UPDATE integration_drafts
          SET updated_at = ?, decided_at = ?, target_json = json_remove(target_json, '$.sinceTs')
        WHERE id = ? AND status = 'sent' AND json_extract(target_json, '$.sinceTs') IS NOT NULL`,
      [now, now, id],
    );
    return result.rowsAffected > 0;
  }
  if (ending === 'refused') {
    const result = await db.execute(
      `UPDATE integration_drafts
          SET status = 'pending', updated_at = ?,
              target_json = json_remove(target_json, '$.sinceTs')
        WHERE id = ? AND status = 'sent' AND decided_at IS NULL AND updated_at = ?`,
      [now, id, claimedAt],
    );
    return result.rowsAffected > 0;
  }
  const result = await db.execute(
    `UPDATE integration_drafts
        SET updated_at = ?, decided_at = ?
      WHERE id = ? AND status = 'sent' AND decided_at IS NULL AND updated_at = ?`,
    [now, now, id, claimedAt],
  );
  return result.rowsAffected > 0;
};

type DiscardIntegrationDraftParams = {
  readonly db: Database;
  readonly id: string;
  readonly seenAt: number;
};

export const discardIntegrationDraft = async ({
  db,
  id,
  seenAt,
}: DiscardIntegrationDraftParams): Promise<boolean> => {
  const now = Date.now();
  const result = await db.execute(
    `UPDATE integration_drafts
        SET status = 'discarded', updated_at = ?, decided_at = ?,
            target_json = json_remove(target_json, '$.sinceTs')
      WHERE id = ? AND updated_at = ? AND ${IS_OPEN}`,
    [now, now, id, seenAt],
  );
  return result.rowsAffected > 0;
};
