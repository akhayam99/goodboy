import {
  diagnoseAdmission,
  type AdmissionChild,
  type AdmissionChildRefusal,
  type AdmissionSnapshot,
  type AdmissionSubstep,
  type AutoDelegationRole,
  type AutoRefusalCode,
} from '@goodboy/core/auto';
import { sha256Hex } from '@goodboy/core/slug';
import {
  AUTO_ADMISSION_TREE_ABORT,
  autoAdmissionArtifactAbort,
  autoAdmissionSubstepAbort,
  autoAdmissionTreeStatement,
  autoReviseArtifactStatements,
  autoSubstepStatements,
  insertAutoDelegationStatement,
  insertAutoReservationStatement,
  listAutoDelegationsOfRequest,
  type AutoDelegation,
  type AutoJsonObject,
  type Database,
  type Statement,
} from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type ArtifactId,
  type AutoAttemptId,
  type AutoBatchId,
  type AutoDelegationId,
  type AutoReservationId,
  type AutoRequestId,
  type AutoTreeId,
} from '@goodboy/types';
import { admissionStateOf } from './admission/admissionStateOf';
import { inputArtifactStatementsOf } from './admission/inputArtifactStatementsOf';
import { readAdmissionSnapshot } from './admission/readAdmissionSnapshot';

const MAX_RACE_RETRIES = 3;

export type AdmitChildInput = Readonly<{
  delegationId: AutoDelegationId;
  childAgentId: AgentId;
  attemptId: AutoAttemptId;
  role: AutoDelegationRole;
  request: AutoJsonObject;
  target: AutoJsonObject;
  routing: AutoJsonObject;
  reviseOf: Readonly<{ artifactId: ArtifactId; expectedRevision: number }> | null;
  inputArtifacts: ReadonlyArray<Readonly<{ artifactId: ArtifactId; revision: number }>>;
  isConfirmForced: boolean;
  isProposal?: boolean;
  deadlineAt: number;
  retryOf?: AutoDelegationId | null;
  substep?: AdmissionSubstep | null;
}>;

export type AdmitBatchParams = Readonly<{
  db: Database;
  treeId: AutoTreeId;
  ownerId: string;
  nowMs: number;
  callerAgentId: AgentId;
  generation: number;
  runId: string;
  requestId: AutoRequestId;
  requestHash: string;
  batchId: AutoBatchId;
  children: ReadonlyArray<AdmitChildInput>;
  isPlanApprovalRequired: boolean;
  extraStatements?: ReadonlyArray<Statement>;
}>;

type AdmitReceiptEntry = Readonly<{
  delegationId: AutoDelegationId;
  childAgentId: AgentId;
  attemptId: AutoAttemptId;
  role: string;
  state: 'accepted' | 'awaiting_confirm';
}>;

type AdmitReceipt = Readonly<{
  requestId: AutoRequestId;
  batchId: AutoBatchId;
  delegations: ReadonlyArray<AdmitReceiptEntry>;
}>;

export type AdmitOutcome =
  | Readonly<{ kind: 'accepted'; receipt: AdmitReceipt }>
  | Readonly<{ kind: 'replayed'; receipt: AdmitReceipt }>
  | Readonly<{
      kind: 'refused';
      code: AutoRefusalCode;
      perChild: ReadonlyArray<AdmissionChildRefusal>;
    }>;

type ToAdmissionChildParams = {
  readonly child: AdmitChildInput;
};

const toAdmissionChild = ({ child }: ToAdmissionChildParams): AdmissionChild => ({
  childAgentId: child.childAgentId,
  role: child.role,
  reviseOf:
    child.reviseOf === null
      ? null
      : { artifactId: child.reviseOf.artifactId, revision: child.reviseOf.expectedRevision },
  inputArtifacts: child.inputArtifacts.map((ref) => ({
    artifactId: ref.artifactId,
    revision: ref.revision,
  })),
  substep: child.substep ?? null,
  isRetry: child.retryOf !== undefined && child.retryOf !== null,
  step: typeof child.request['step'] === 'string' ? child.request['step'] : null,
});

type ReceiptOfRowsParams = {
  readonly rows: ReadonlyArray<AutoDelegation>;
  readonly requestId: AutoRequestId;
};

const receiptOfRows = ({ rows, requestId }: ReceiptOfRowsParams): AdmitReceipt => {
  const delegations = rows.map((row) => ({
    delegationId: row.id,
    childAgentId: row.childAgentId,
    attemptId: row.firstAttemptId,
    role: row.role,
    state: row.state === 'awaiting_confirm' ? ('awaiting_confirm' as const) : ('accepted' as const),
  }));
  return {
    requestId,
    batchId: rows[0]?.batchId ?? brandId<AutoBatchId>({ value: 'unknown' }),
    delegations,
  };
};

type BuildStatementsParams = {
  readonly params: AdmitBatchParams;
  readonly snapshot: AdmissionSnapshot;
};

type BodyHashOfParams = {
  readonly snapshot: AdmissionSnapshot;
  readonly artifactId: string;
};

const bodyHashOf = ({ snapshot, artifactId }: BodyHashOfParams): string | null => {
  const facts = snapshot.artifacts.find((candidate) => candidate.artifactId === artifactId);
  const live = facts?.live;
  if (live === undefined || live === null) {
    return null;
  }
  return sha256Hex(live.sourceText);
};

const buildStatements = ({ params, snapshot }: BuildStatementsParams): ReadonlyArray<Statement> => {
  const tree = snapshot.tree;
  if (tree === null) {
    return [];
  }
  const statements: Statement[] = [
    autoAdmissionTreeStatement({
      treeId: params.treeId,
      rootAgentId: tree.rootAgentId,
      ownerId: params.ownerId,
      nowMs: params.nowMs,
      generation: params.generation,
      runId: params.runId,
      count: params.children.length,
    }),
  ];
  for (const [slot, child] of params.children.entries()) {
    if (child.substep !== undefined && child.substep !== null) {
      statements.push(
        ...autoSubstepStatements({
          treeId: params.treeId,
          slot,
          parentDelegationId: brandId<AutoDelegationId>({
            value: child.substep.parentDelegationId,
          }),
          questionId: child.substep.questionId,
          generation: params.generation,
        }),
      );
    }
    if (child.reviseOf !== null) {
      statements.push(
        ...autoReviseArtifactStatements({
          treeId: params.treeId,
          slot,
          artifactId: child.reviseOf.artifactId,
          expectedRevision: child.reviseOf.expectedRevision,
          childAgentId: child.childAgentId,
          role: child.role,
          delegationId: child.delegationId,
          nowMs: params.nowMs,
        }),
      );
    }
    if (snapshot.leadPlan !== undefined && snapshot.leadPlan !== null) {
      statements.push({
        sql: `SELECT 1 FROM session_artifacts WHERE id = ? AND revision = ? AND status = 'active'`,
        params: [snapshot.leadPlan.artifactId, snapshot.leadPlan.revision],
        abortWhen: 'noRows',
        abortCode: autoAdmissionArtifactAbort({ slot }),
      });
    }
    statements.push(
      ...inputArtifactStatementsOf({
        treeId: params.treeId,
        slot,
        role: child.role,
        inputArtifacts: child.inputArtifacts,
        snapshot,
        nowMs: params.nowMs,
      }),
    );
  }
  for (const [slot, child] of params.children.entries()) {
    const revise = child.reviseOf;
    statements.push(
      insertAutoDelegationStatement({
        delegation: {
          id: child.delegationId,
          treeId: params.treeId,
          generation: params.generation,
          requestId: params.requestId,
          requestHash: params.requestHash,
          batchId: params.batchId,
          slot,
          childAgentId: child.childAgentId,
          firstAttemptId: child.attemptId,
          role: child.role,
          request: {
            ...child.request,
            isStartConfirmed: false,
            capture:
              revise === null
                ? { mode: 'new' }
                : {
                    mode: 'revise',
                    artifactId: revise.artifactId,
                    baseRevision: revise.expectedRevision,
                    contentHash: bodyHashOf({ snapshot, artifactId: revise.artifactId }),
                  },
            inputArtifacts: child.inputArtifacts.map((ref) => ({
              artifactId: ref.artifactId,
              revision: ref.revision,
              contentHash: bodyHashOf({ snapshot, artifactId: ref.artifactId }),
            })),
          },
          target: child.target,
          routing: child.routing,
          state: admissionStateOf({
            permissions: snapshot.permissions,
            role: child.role,
            isConfirmForced: child.isConfirmForced,
            isProposal: child.isProposal === true,
          }),
          retryOf: child.retryOf ?? null,
          reviseOf: revise === null ? null : revise.artifactId,
          baseRevision: revise === null ? null : revise.expectedRevision,
          isAdopted: false,
          spawnedByRunId: params.runId,
          deadlineAt: child.deadlineAt,
          nowMs: params.nowMs,
        },
      }),
      insertAutoReservationStatement({
        id: brandId<AutoReservationId>({ value: `reservation-${child.attemptId}` }),
        treeId: params.treeId,
        ownerKind: 'attempt',
        ownerId: child.attemptId,
        reservedUsd: 0,
        nowMs: params.nowMs,
      }),
    );
  }
  statements.push(...(params.extraStatements ?? []));
  return statements;
};

type ReplayParams = {
  readonly db: Database;
  readonly treeId: AutoTreeId;
  readonly requestId: AutoRequestId;
  readonly requestHash: string;
};

export const replayAdmission = async ({
  db,
  treeId,
  requestId,
  requestHash,
}: ReplayParams): Promise<AdmitOutcome | null> => {
  const rows = await listAutoDelegationsOfRequest({ db, treeId, requestId });
  if (rows.length === 0) {
    return null;
  }
  if (rows[0]?.requestHash !== requestHash) {
    return { kind: 'refused', code: 'request_conflict', perChild: [] };
  }
  const receipt = receiptOfRows({ rows, requestId });
  return { kind: 'replayed', receipt };
};

type ResolveRequestParams = {
  readonly db: Database;
  readonly treeId: AutoTreeId;
  readonly requestIdText: string;
  readonly requestHash: string;
  readonly canDerive: boolean;
};

export const resolveRequestReplay = async ({
  db,
  treeId,
  requestIdText,
  requestHash,
  canDerive,
}: ResolveRequestParams) => {
  const asked = brandId<AutoRequestId>({ value: requestIdText });
  const rows = await listAutoDelegationsOfRequest({ db, treeId, requestId: asked });
  const isTaken = canDerive && rows.length > 0 && rows[0]?.requestHash !== requestHash;
  const requestId = isTaken
    ? brandId<AutoRequestId>({ value: `${requestIdText}-${requestHash.slice(0, 8)}` })
    : asked;
  return { requestId, replay: await replayAdmission({ db, treeId, requestId, requestHash }) };
};

type IsRaceAbortParams = {
  readonly abortCode: string;
  readonly slots: number;
};

const isRaceAbort = ({ abortCode, slots }: IsRaceAbortParams): boolean =>
  abortCode === AUTO_ADMISSION_TREE_ABORT ||
  Array.from({ length: slots }, (_, slot) => [
    autoAdmissionArtifactAbort({ slot }),
    autoAdmissionSubstepAbort({ slot }),
  ])
    .flat()
    .includes(abortCode);

export const admitBatch = async (params: AdmitBatchParams): Promise<AdmitOutcome> => {
  const children = params.children.map((child) => toAdmissionChild({ child }));
  for (let attempt = 0; attempt < MAX_RACE_RETRIES; attempt += 1) {
    const replay = await replayAdmission({
      db: params.db,
      treeId: params.treeId,
      requestId: params.requestId,
      requestHash: params.requestHash,
    });
    if (replay !== null) {
      return replay;
    }
    const snapshot = await readAdmissionSnapshot({
      db: params.db,
      treeId: params.treeId,
      ownerId: params.ownerId,
      nowMs: params.nowMs,
      callerAgentId: params.callerAgentId,
      expectedGeneration: params.generation,
      expectedRunId: params.runId,
      children,
      isPlanApprovalRequired: params.isPlanApprovalRequired,
    });
    const verdict = diagnoseAdmission({ snapshot, children });
    if (verdict.kind === 'refused') {
      return { kind: 'refused', code: verdict.code, perChild: verdict.perChild };
    }
    const outcome = await params.db.transaction({
      statements: buildStatements({ params, snapshot }),
    });
    if (outcome.status === 'committed') {
      const entries = params.children.map((child) => ({
        delegationId: child.delegationId,
        childAgentId: child.childAgentId,
        attemptId: child.attemptId,
        role: child.role,
        state: admissionStateOf({
          permissions: snapshot.permissions,
          role: child.role,
          isConfirmForced: child.isConfirmForced,
          isProposal: child.isProposal === true,
        }),
      }));
      return {
        kind: 'accepted',
        receipt: { requestId: params.requestId, batchId: params.batchId, delegations: entries },
      };
    }
    if (!isRaceAbort({ abortCode: outcome.abortCode, slots: params.children.length })) {
      throw new Error(`Auto admission aborted on ${outcome.abortCode}`);
    }
  }
  return { kind: 'refused', code: 'tree_busy', perChild: [] };
};
