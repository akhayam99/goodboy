import type { AutoDelegationId, AutoTreeId } from '@goodboy/types';
import type { Database, PlainStatement } from '../client';

export const AUTO_ATTACHMENT_RESOLVERS = ['agent', 'user'] as const;

export type AutoAttachmentResolver = (typeof AUTO_ATTACHMENT_RESOLVERS)[number];

type ResolvedRow = {
  readonly attachment_id: string;
};

type ListParams = {
  readonly db: Database;
  readonly treeId: AutoTreeId;
};

export const listResolvedAutoAttachments = async ({
  db,
  treeId,
}: ListParams): Promise<ReadonlySet<string>> => {
  const rows = await db.select<ResolvedRow>(
    'SELECT attachment_id FROM auto_attachment_resolved WHERE tree_id = ?',
    [treeId],
  );
  return new Set(rows.map((row) => row.attachment_id));
};

type ResolveParams = ListParams & {
  readonly attachmentIds: ReadonlyArray<string>;
  readonly resolvedBy: AutoAttachmentResolver;
  readonly delegationId: AutoDelegationId | null;
  readonly nowMs: number;
};

export const resolveAutoAttachmentStatements = ({
  treeId,
  attachmentIds,
  resolvedBy,
  delegationId,
  nowMs,
}: Omit<ResolveParams, 'db'>): ReadonlyArray<PlainStatement> =>
  attachmentIds.map((attachmentId) => ({
    sql: `INSERT INTO auto_attachment_resolved
      (id, tree_id, attachment_id, resolved_by, delegation_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (tree_id, attachment_id) DO NOTHING`,
    params: [
      `${treeId}:${attachmentId}`,
      treeId,
      attachmentId,
      resolvedBy,
      delegationId,
      nowMs,
      nowMs,
    ],
  }));

export const resolveAutoAttachments = async ({ db, ...rest }: ResolveParams): Promise<void> => {
  if (rest.attachmentIds.length === 0) {
    return;
  }
  await db.transaction({ statements: resolveAutoAttachmentStatements(rest) });
};

type ReopenParams = ListParams & {
  readonly attachmentId: string;
};

export const reopenAutoAttachment = async ({
  db,
  treeId,
  attachmentId,
}: ReopenParams): Promise<void> => {
  await db.execute('DELETE FROM auto_attachment_resolved WHERE tree_id = ? AND attachment_id = ?', [
    treeId,
    attachmentId,
  ]);
};
