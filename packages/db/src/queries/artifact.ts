import type {
  AgentId,
  ArtifactId,
  ArtifactKind,
  ArtifactSourceFormat,
  ArtifactStatus,
  ImplementationCluster,
  IsoDateTime,
  PlanArtifactMetadata,
  ReportArtifactMetadata,
  SessionArtifact,
  SessionId,
  WireframeArtifactMetadata,
  WorkflowRunId,
} from '@goodboy/types';
import { isRecord } from '@goodboy/types/helpers';
import type { Database } from '../client';
import { isJsonValue, parseJsonStrict } from '../shared/parseJsonColumn';
import { artifactRevisionInsert, type ArtifactRevisionNote } from './artifactRevision';
import { isWorkflowRoutingProposal } from './workflowRoutingCodec';

type ArtifactRow = {
  readonly id: string;
  readonly session_id: string;
  readonly agent_id: string;
  readonly workflow_run_id: string | null;
  readonly kind: string;
  readonly schema_version: number;
  readonly title: string;
  readonly source_format: string;
  readonly source_text: string;
  readonly metadata_json: string;
  readonly status: string;
  readonly revision: number;
  readonly source_turn_id: string | null;
  readonly created_at: number;
  readonly updated_at: number;
  readonly opened_at: number | null;
};

export type InsertArtifactInput = {
  readonly id: ArtifactId;
  readonly sessionId: SessionId;
  readonly agentId: AgentId;
  readonly workflowRunId?: WorkflowRunId | null;
  readonly kind: ArtifactKind;
  readonly schemaVersion: number;
  readonly title: string;
  readonly sourceFormat: ArtifactSourceFormat;
  readonly sourceText: string;
  readonly metadata: SessionArtifact['metadata'];
  readonly status?: ArtifactStatus;
  readonly sourceTurnId?: string | null;
  readonly note?: ArtifactRevisionNote;
};

export type UpdateArtifactSourceInput = {
  readonly id: ArtifactId;
  readonly title: string;
  readonly sourceFormat: ArtifactSourceFormat;
  readonly sourceText: string;
  readonly metadata: SessionArtifact['metadata'];
  readonly note?: ArtifactRevisionNote;
};

type DatabaseParams = {
  readonly db: Database;
};

type ArtifactIdParams = DatabaseParams & {
  readonly artifactId: ArtifactId;
};

type KindScopedParams = ArtifactIdParams & {
  readonly kind?: ArtifactKind;
};

type ArtifactStatusParams = KindScopedParams & {
  readonly status: ArtifactStatus;
};

const kindScope = (
  kind: ArtifactKind | undefined,
): { readonly clause: string; readonly params: ReadonlyArray<string> } =>
  kind === undefined ? { clause: '', params: [] } : { clause: ' AND kind = ?', params: [kind] };

type SessionParams = DatabaseParams & {
  readonly sessionId: SessionId;
};

const ARTIFACT_SELECT = `SELECT id, session_id, agent_id, workflow_run_id, kind,
  schema_version, title, source_format, source_text, metadata_json, status,
  revision, source_turn_id, created_at, updated_at, opened_at FROM session_artifacts`;

const isImplementationCluster = (value: unknown): value is ImplementationCluster => {
  if (!isRecord(value)) {
    return false;
  }
  if (typeof value['title'] !== 'string' || typeof value['instructions'] !== 'string') {
    return false;
  }
  const proposal = value['routingProposal'];
  if (proposal === undefined || proposal === null) {
    return true;
  }
  return isWorkflowRoutingProposal(proposal);
};

const planMetadataForWrite = (value: unknown): PlanArtifactMetadata => {
  if (!isRecord(value)) {
    throw new Error('Invalid plan artifact metadata');
  }
  const clusters = value['clusters'];
  if (clusters === undefined || clusters === null) {
    return {};
  }
  if (!Array.isArray(clusters)) {
    throw new Error('Invalid plan artifact clusters');
  }
  const valid = clusters.filter(isImplementationCluster);
  if (valid.length !== clusters.length) {
    throw new Error('Invalid implementation cluster routing proposal');
  }
  return valid.length > 0 ? { clusters: valid } : {};
};

const planMetadataForRead = (value: unknown): PlanArtifactMetadata => {
  if (!isRecord(value)) {
    return {};
  }
  const clusters = value['clusters'];
  if (!Array.isArray(clusters)) {
    return {};
  }
  const valid = clusters.filter(isImplementationCluster);
  return valid.length > 0 ? { clusters: valid } : {};
};

const reportMetadata = (value: unknown): ReportArtifactMetadata => {
  if (!isRecord(value) || typeof value['reportType'] !== 'string') {
    throw new Error('Invalid report artifact metadata');
  }
  return { reportType: value['reportType'] };
};

const wireframeMetadata = (value: unknown): WireframeArtifactMetadata => {
  if (!isRecord(value)) {
    throw new Error('Invalid wireframe artifact metadata');
  }
  const fidelity = value['fidelity'];
  const designProfile = value['designProfile'];
  if ((fidelity !== 'low' && fidelity !== 'high') || !isRecord(designProfile)) {
    throw new Error('Invalid wireframe artifact metadata');
  }
  return { fidelity, designProfile };
};

type MetadataParams = {
  readonly kind: ArtifactKind;
  readonly value: unknown;
};

const metadataForWrite = ({ kind, value }: MetadataParams): SessionArtifact['metadata'] => {
  if (kind === 'plan') {
    return planMetadataForWrite(value);
  }
  if (kind === 'report') {
    return reportMetadata(value);
  }
  return wireframeMetadata(value);
};

const metadataForRead = ({ kind, value }: MetadataParams): SessionArtifact['metadata'] => {
  if (kind === 'plan') {
    return planMetadataForRead(value);
  }
  if (kind === 'report') {
    return reportMetadata(value);
  }
  return wireframeMetadata(value);
};

const parseMetadata = ({
  kind,
  value,
}: {
  readonly kind: ArtifactKind;
  readonly value: string;
}) => {
  const parsed = parseJsonStrict({ value, isValid: isJsonValue, label: 'artifact metadata JSON' });
  return metadataForRead({ kind, value: parsed });
};

const artifactKind = (value: string): ArtifactKind => {
  if (value === 'plan' || value === 'report' || value === 'wireframe') {
    return value;
  }
  throw new Error(`Invalid artifact kind: ${value}`);
};

const artifactStatus = (value: string): ArtifactStatus => {
  if (
    value === 'active' ||
    value === 'consumed' ||
    value === 'superseded' ||
    value === 'discarded'
  ) {
    return value;
  }
  throw new Error(`Invalid artifact status: ${value}`);
};

const toSessionArtifact = (row: ArtifactRow): SessionArtifact => {
  const kind = artifactKind(row.kind);
  const common = {
    id: row.id as ArtifactId,
    sessionId: row.session_id as SessionId,
    agentId: row.agent_id as AgentId,
    workflowRunId: row.workflow_run_id === null ? null : (row.workflow_run_id as WorkflowRunId),
    schemaVersion: row.schema_version,
    title: row.title,
    sourceText: row.source_text,
    status: artifactStatus(row.status),
    revision: row.revision,
    sourceTurnId: row.source_turn_id,
    createdAt: new Date(row.created_at).toISOString() as IsoDateTime,
    updatedAt: new Date(row.updated_at).toISOString() as IsoDateTime,
    openedAt:
      row.opened_at === null ? null : (new Date(row.opened_at).toISOString() as IsoDateTime),
  };
  if (kind === 'plan') {
    if (row.source_format !== 'markdown') {
      throw new Error('Invalid plan artifact source format');
    }
    return {
      ...common,
      kind,
      sourceFormat: row.source_format,
      metadata: parseMetadata({ kind, value: row.metadata_json }) as PlanArtifactMetadata,
    };
  }
  if (kind === 'report') {
    if (row.source_format !== 'markdown') {
      throw new Error('Invalid report artifact source format');
    }
    return {
      ...common,
      kind,
      sourceFormat: row.source_format,
      metadata: parseMetadata({ kind, value: row.metadata_json }) as ReportArtifactMetadata,
    };
  }
  if (row.source_format !== 'json') {
    throw new Error('Invalid wireframe artifact source format');
  }
  return {
    ...common,
    kind,
    sourceFormat: row.source_format,
    metadata: parseMetadata({ kind, value: row.metadata_json }) as WireframeArtifactMetadata,
  };
};

type SkippedReasonParams = {
  readonly error: unknown;
};

const skippedReason = ({ error }: SkippedReasonParams): string =>
  error instanceof Error ? error.message.slice(0, 120) : 'unreadable';

type ToDomainOrSkipParams = {
  readonly row: ArtifactRow;
};

const toDomainOrSkip = ({ row }: ToDomainOrSkipParams): SessionArtifact | null => {
  try {
    return toSessionArtifact(row);
  } catch (error) {
    console.warn(`[artifact] skipped row ${row.id}: ${skippedReason({ error })}`);
    return null;
  }
};

const selectArtifact = async ({
  db,
  artifactId,
}: ArtifactIdParams): Promise<SessionArtifact | null> => {
  const rows = await db.select<ArtifactRow>(`${ARTIFACT_SELECT} WHERE id = ?`, [artifactId]);
  const row = rows[0];
  return row === undefined ? null : toSessionArtifact(row);
};

export const insertArtifact = async ({
  db,
  input,
}: DatabaseParams & { readonly input: InsertArtifactInput }): Promise<SessionArtifact> => {
  const metadata = metadataForWrite({ kind: input.kind, value: input.metadata });
  const metadataJson = JSON.stringify(metadata);
  const now = Date.now();
  await db.transaction({
    statements: [
      {
        sql: `INSERT INTO session_artifacts (
       id, session_id, agent_id, workflow_run_id, kind, schema_version, title,
       source_format, source_text, metadata_json, status, revision, source_turn_id,
       created_at, updated_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
        params: [
          input.id,
          input.sessionId,
          input.agentId,
          input.workflowRunId ?? null,
          input.kind,
          input.schemaVersion,
          input.title,
          input.sourceFormat,
          input.sourceText,
          metadataJson,
          input.status ?? 'active',
          input.sourceTurnId ?? null,
          now,
          now,
        ],
      },
      artifactRevisionInsert({
        artifactId: input.id,
        title: input.title,
        sourceText: input.sourceText,
        metadataJson,
        note: input.note ?? { author: 'agent' },
        createdAt: now,
      }),
    ],
  });
  const artifact = await selectArtifact({ db, artifactId: input.id });
  if (artifact === null) {
    throw new Error(`Artifact insert failed: ${input.id}`);
  }
  return artifact;
};

export const getArtifact = async ({
  db,
  artifactId,
}: ArtifactIdParams): Promise<SessionArtifact | null> => selectArtifact({ db, artifactId });

export const getArtifactBySourceTurn = async ({
  db,
  agentId,
  sourceTurnId,
}: DatabaseParams & {
  readonly agentId: AgentId;
  readonly sourceTurnId: string;
}): Promise<SessionArtifact | null> => {
  const rows = await db.select<ArtifactRow>(
    `${ARTIFACT_SELECT} WHERE agent_id = ? AND source_turn_id = ?`,
    [agentId, sourceTurnId],
  );
  const row = rows[0];
  return row === undefined ? null : toSessionArtifact(row);
};

export const listArtifactsForSession = async ({
  db,
  sessionId,
}: SessionParams): Promise<ReadonlyArray<SessionArtifact>> => {
  const rows = await db.select<ArtifactRow>(
    `${ARTIFACT_SELECT} WHERE session_id = ? ORDER BY created_at ASC`,
    [sessionId],
  );
  return rows.flatMap((row) => {
    const artifact = toDomainOrSkip({ row });
    return artifact === null ? [] : [artifact];
  });
};

type SessionsParams = DatabaseParams & {
  readonly sessionIds: ReadonlyArray<SessionId>;
};

export const listArtifactsForSessions = async ({
  db,
  sessionIds,
}: SessionsParams): Promise<ReadonlyArray<SessionArtifact>> => {
  if (sessionIds.length === 0) {
    return [];
  }
  const rows = await db.select<ArtifactRow>(
    `${ARTIFACT_SELECT} WHERE session_id IN (${sessionIds.map(() => '?').join(', ')})
     ORDER BY created_at ASC`,
    sessionIds,
  );
  return rows.flatMap((row) => {
    const artifact = toDomainOrSkip({ row });
    return artifact === null ? [] : [artifact];
  });
};

export type ArtifactMirrorCursor = Readonly<{ createdAt: number; id: string }>;

export type ArtifactMirrorRow = Readonly<{
  artifact: SessionArtifact;
  workspaceSlug: string;
}>;

export type ArtifactMirrorPage = Readonly<{
  rows: ReadonlyArray<ArtifactMirrorRow>;
  next: ArtifactMirrorCursor | null;
}>;

type ArtifactMirrorPageParams = DatabaseParams & {
  readonly after: ArtifactMirrorCursor | null;
  readonly limit: number;
};

const MIRROR_SELECT = `SELECT a.id, a.session_id, a.agent_id, a.workflow_run_id, a.kind,
  a.schema_version, a.title, a.source_format, a.source_text, a.metadata_json, a.status,
  a.revision, a.source_turn_id, a.created_at, a.updated_at, a.opened_at,
  w.slug AS workspace_slug
  FROM session_artifacts a
  JOIN sessions s ON s.id = a.session_id
  JOIN workspaces w ON w.id = s.workspace_id`;

export const listArtifactMirrorPage = async ({
  db,
  after,
  limit,
}: ArtifactMirrorPageParams): Promise<ArtifactMirrorPage> => {
  const rows =
    after === null
      ? await db.select<ArtifactRow & { readonly workspace_slug: string }>(
          `${MIRROR_SELECT} ORDER BY a.created_at ASC, a.id ASC LIMIT ?`,
          [limit],
        )
      : await db.select<ArtifactRow & { readonly workspace_slug: string }>(
          `${MIRROR_SELECT} WHERE a.created_at > ? OR (a.created_at = ? AND a.id > ?)
            ORDER BY a.created_at ASC, a.id ASC LIMIT ?`,
          [after.createdAt, after.createdAt, after.id, limit],
        );
  const last = rows[rows.length - 1];
  return {
    rows: rows.flatMap((row) => {
      const artifact = toDomainOrSkip({ row });
      return artifact === null ? [] : [{ artifact, workspaceSlug: row.workspace_slug }];
    }),
    next:
      last === undefined || rows.length < limit
        ? null
        : { createdAt: last.created_at, id: last.id },
  };
};

const ARTIFACT_GONE = 'ARTIFACT_GONE';

export const updateArtifactSource = async ({
  db,
  input,
}: DatabaseParams & { readonly input: UpdateArtifactSourceInput }): Promise<SessionArtifact> => {
  const existing = await selectArtifact({ db, artifactId: input.id });
  if (existing === null) {
    throw new Error(`Artifact not found: ${input.id}`);
  }
  const metadata = metadataForWrite({ kind: existing.kind, value: input.metadata });
  const metadataJson = JSON.stringify(metadata);
  const now = Date.now();
  const outcome = await db.transaction({
    statements: [
      {
        sql: `UPDATE session_artifacts
         SET title = ?, source_format = ?, source_text = ?, metadata_json = ?,
             revision = revision + 1, updated_at = ?
         WHERE id = ?`,
        params: [input.title, input.sourceFormat, input.sourceText, metadataJson, now, input.id],
        abortWhen: 'noChanges',
        abortCode: ARTIFACT_GONE,
      },
      artifactRevisionInsert({
        artifactId: input.id,
        title: input.title,
        sourceText: input.sourceText,
        metadataJson,
        note: input.note ?? { author: 'user' },
        createdAt: now,
      }),
    ],
  });
  if (outcome.status === 'aborted') {
    throw new Error(`Artifact update failed: ${input.id}`);
  }
  const artifact = await selectArtifact({ db, artifactId: input.id });
  if (artifact === null) {
    throw new Error(`Artifact update failed: ${input.id}`);
  }
  return artifact;
};

export const setArtifactStatus = async ({
  db,
  artifactId,
  status,
  kind,
}: ArtifactStatusParams): Promise<void> => {
  const scope = kindScope(kind);
  await db.execute(
    `UPDATE session_artifacts SET status = ?, updated_at = ? WHERE id = ?${scope.clause}`,
    [status, Date.now(), artifactId, ...scope.params],
  );
};

export const deleteArtifact = async ({ db, artifactId, kind }: KindScopedParams): Promise<void> => {
  await setArtifactStatus({
    db,
    artifactId,
    status: 'discarded',
    ...(kind !== undefined && { kind }),
  });
};

export const restoreArtifact = async ({
  db,
  artifactId,
  kind,
}: KindScopedParams): Promise<void> => {
  await setArtifactStatus({
    db,
    artifactId,
    status: 'active',
    ...(kind !== undefined && { kind }),
  });
};

export const removeArtifact = async ({ db, artifactId, kind }: KindScopedParams): Promise<void> => {
  const scope = kindScope(kind);
  await db.execute(`DELETE FROM session_artifacts WHERE id = ?${scope.clause}`, [
    artifactId,
    ...scope.params,
  ]);
};
