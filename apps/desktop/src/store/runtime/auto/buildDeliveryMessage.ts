import {
  AUTO_LEAD_EXCHANGES,
  AUTO_TURN_CEILING_USD,
  attachmentsOutlineOf,
  buildArtifactBodiesBlock,
  carriedRequestOf,
  buildArtifactLedgerBlock,
  buildDeliveryParts,
  buildMountsLine,
  openPullRequestLineOf,
  userAsksBlockOf,
  answersGivenBlockOf,
  filesChangedBlockOf,
  reportsBlockOf,
  buildStateDigest,
  isResultsPayload,
  isUserPayload,
  leadExchangesBlockOf,
  parseSubstepNeeds,
  storedResultOf,
  substepLinkOf,
  type AutoLedgerEntry,
  type AutoSubstepRole,
  type DeliveryArtifactBody,
  type DigestDelegation,
  type LeadDeliveryPart,
  type LeadExchange,
  type MountPullRequestFact,
  type PickableMount,
  type UserPayload,
  isLeadPlanOwner,
} from '@goodboy/core/auto';
import {
  listAutoArtifactLedger,
  listAutoAttemptsOfDelegation,
  listAutoDelegations,
  listAutoOutbox,
  type AutoDelegation,
  type AutoOutboxRow,
  type AutoTree,
  type Database,
} from '@goodboy/db';
import type { AgentId } from '@goodboy/types';
import { browserAskQuestion } from './browser/browserAskQuestion';
import { autoChildLabelsOf } from '../../../features/auto/autoChildLabelsOf';
import { folderHolderOf } from '../../../features/auto/folderHolderOf';
import { readAttachmentLedger } from './attachments/readAttachmentLedger';
import { leadPlanBlockOf } from './plan/leadPlanBlockOf';
import { runLedgerBlockOf } from './runLedger/runLedgerBlockOf';
import { treeArtifacts } from './treeArtifacts';
import { treeBudget } from './treeBudget';
import { readSessionReach } from './level/readSessionReach';
import { waitingReturnsOf } from './returns/waitingReturnsOf';

export type BuildDeliveryMessageParams = Readonly<{
  db: Database;
  tree: AutoTree;
  rows: ReadonlyArray<AutoOutboxRow>;
  mounts: ReadonlyArray<PickableMount>;
  branchLines?: string;
  pullRequests?: ReadonlyArray<MountPullRequestFact>;
  finishedIds?: ReadonlyArray<string>;
  askCalls?: ReadonlyMap<string, string>;
  userActsLine?: string;
  nowMs: number;
}>;

type RestartMarkParams = {
  readonly payload: unknown;
};

const isRestartPayload = ({ payload }: RestartMarkParams): boolean =>
  typeof payload === 'object' &&
  payload !== null &&
  'restartOf' in payload &&
  typeof payload.restartOf === 'string';

type DigestParams = {
  readonly db: Database;
  readonly delegations: ReadonlyArray<AutoDelegation>;
  readonly askCalls: ReadonlyMap<string, string>;
  readonly nowMs: number;
};

type QuestionParams = {
  readonly snapshot: unknown;
};

const questionTextOf = ({ snapshot }: QuestionParams): string => {
  if (typeof snapshot !== 'object' || snapshot === null || !('question' in snapshot)) {
    return '';
  }
  return typeof snapshot.question === 'string' ? snapshot.question : '';
};

const needsOf = ({ snapshot }: QuestionParams): AutoSubstepRole | null => {
  if (typeof snapshot !== 'object' || snapshot === null || !('needs' in snapshot)) {
    return null;
  }
  return parseSubstepNeeds({ role: snapshot.needs });
};

const LIVE_ATTEMPT_STATES: ReadonlyArray<string> = ['starting', 'running'];

const digestDelegations = async ({
  db,
  delegations,
  askCalls,
}: DigestParams): Promise<ReadonlyArray<DigestDelegation>> =>
  Promise.all(
    delegations.map(async (delegation): Promise<DigestDelegation> => {
      const task = delegation.request['task'];
      const link = substepLinkOf({ request: delegation.request });
      const askCall = askCalls.get(delegation.id);
      const base = {
        id: delegation.id,
        role: delegation.role,
        state: delegation.state,
        outcome: delegation.outcome,
        task: typeof task === 'string' ? task : '',
        createdAt: delegation.createdAt,
        ...(askCall !== undefined && { askCall }),
        ...(link === null ? {} : { parentId: link.delegationId }),
      };
      const holder = folderHolderOf({ delegation, delegations });
      if (holder !== null) {
        return { ...base, question: null, folderHolderId: holder.id };
      }
      if (delegation.state !== 'paused' && delegation.state !== 'running') {
        return { ...base, question: null };
      }
      const attempts = await listAutoAttemptsOfDelegation({ db, delegationId: delegation.id });
      if (delegation.state === 'running') {
        const isLive = attempts.some((attempt) => LIVE_ATTEMPT_STATES.includes(attempt.state));
        return { ...base, question: null, ...(!isLive && { isEnded: true }) };
      }
      const paused = [...attempts].reverse().find((attempt) => attempt.questionId !== null);
      if (paused === undefined || paused.questionId === null) {
        return { ...base, question: null };
      }
      const needs = needsOf({ snapshot: paused.resultSnapshot });
      return {
        ...base,
        question: {
          questionId: paused.questionId,
          text: questionTextOf({ snapshot: paused.resultSnapshot }),
          ...(browserAskQuestion.askIdOf({ questionId: paused.questionId }) !== null && {
            isOnPage: true,
          }),
          ...(needs === null ? {} : { needs }),
        },
      };
    }),
  );

type ArtifactIdsParams = {
  readonly rows: ReadonlyArray<AutoOutboxRow>;
};

const resultArtifactIds = ({ rows }: ArtifactIdsParams): ReadonlyArray<string> => {
  const ids: string[] = [];
  for (const row of rows) {
    if (!isResultsPayload(row.payload)) {
      continue;
    }
    for (const value of row.payload.results) {
      for (const artifact of storedResultOf({ value })?.artifacts ?? []) {
        if (!ids.includes(artifact.id)) {
          ids.push(artifact.id);
        }
      }
    }
  }
  return ids;
};

type BodiesParams = {
  readonly db: Database;
  readonly tree: AutoTree;
  readonly rows: ReadonlyArray<AutoOutboxRow>;
};

const artifactBodies = async ({
  db,
  tree,
  rows,
}: BodiesParams): Promise<ReadonlyArray<DeliveryArtifactBody>> => {
  const wanted = resultArtifactIds({ rows });
  if (wanted.length === 0) {
    return [];
  }
  const ledger = await listAutoArtifactLedger({ db, treeId: tree.id });
  return wanted.flatMap((id): ReadonlyArray<DeliveryArtifactBody> => {
    const row = ledger.find((entry) => entry.artifact.artifactId === id);
    if (row === undefined) {
      return [];
    }
    return [
      {
        id,
        kind: row.artifact.kind,
        title: row.title,
        revision: row.revision,
        body: row.sourceText,
      },
    ];
  });
};

type RunTextRow = {
  readonly run_id: string;
  readonly delta: string | null;
};

type RepliesParams = {
  readonly db: Database;
  readonly agentId: AgentId;
  readonly runIds: ReadonlyArray<string>;
};

const repliesOfRuns = async ({
  db,
  agentId,
  runIds,
}: RepliesParams): Promise<ReadonlyMap<string, string>> => {
  const texts = new Map<string, string>();
  if (runIds.length === 0) {
    return texts;
  }
  const rows = await db.select<RunTextRow>(
    `SELECT json_extract(payload, '$.runId') AS run_id, json_extract(payload, '$.delta') AS delta
     FROM turn_events
     WHERE agent_id = ? AND json_extract(payload, '$.kind') = 'assistant_text'
       AND json_extract(payload, '$.runId') IN (${runIds.map(() => '?').join(', ')})
     ORDER BY created_at ASC, rowid ASC`,
    [agentId, ...runIds],
  );
  for (const row of rows) {
    texts.set(row.run_id, `${texts.get(row.run_id) ?? ''}${row.delta ?? ''}`);
  }
  return texts;
};

type ExchangesParams = {
  readonly db: Database;
  readonly tree: AutoTree;
  readonly rows: ReadonlyArray<AutoOutboxRow>;
};

const leadExchangesOf = async ({
  db,
  tree,
  rows,
}: ExchangesParams): Promise<ReadonlyArray<LeadExchange>> => {
  const current = new Set(rows.map((row) => String(row.id)));
  const earlier = await listAutoOutbox({
    db,
    treeId: tree.id,
    states: ['accepted'],
    kinds: ['user'],
  });
  const asked = earlier
    .filter((row) => !current.has(String(row.id)) && isUserPayload(row.payload))
    .slice(-AUTO_LEAD_EXCHANGES);
  const replies = await repliesOfRuns({
    db,
    agentId: tree.rootAgentId,
    runIds: asked.flatMap((row) => (row.acceptedRunId === null ? [] : [row.acceptedRunId])),
  });
  return asked.flatMap((row): ReadonlyArray<LeadExchange> =>
    isUserPayload(row.payload)
      ? [
          {
            user: carriedRequestOf({ payload: row.payload, text: row.payload.text }),
            reply: row.acceptedRunId === null ? null : (replies.get(row.acceptedRunId) ?? null),
          },
        ]
      : [],
  );
};

const earlierUserAsksOf = async ({
  db,
  tree,
  rows,
}: ExchangesParams): Promise<ReadonlyArray<string>> => {
  const current = new Set(rows.map((row) => String(row.id)));
  const earlier = await listAutoOutbox({
    db,
    treeId: tree.id,
    states: ['accepted'],
    kinds: ['user'],
  });
  const asks = earlier.flatMap((row): ReadonlyArray<string> => {
    if (current.has(String(row.id)) || !isUserPayload(row.payload)) {
      return [];
    }
    const { origin } = row.payload;
    if (origin !== undefined && origin !== 'operator') {
      return [];
    }
    return [carriedRequestOf({ payload: row.payload })];
  });
  return asks.slice(1);
};

type GivenParams = {
  readonly payload: UserPayload;
};

const givenTextsOf = ({ payload }: GivenParams): ReadonlyArray<string> => {
  const isForOneCall = (payload.permissionOnceAllows ?? []).length > 0;
  if (!isForOneCall) {
    return [carriedRequestOf({ payload, text: payload.text })];
  }
  return payload.userText === undefined ? [] : [payload.userText];
};

const answersGivenOf = async ({
  db,
  tree,
  rows,
}: ExchangesParams): Promise<ReadonlyArray<string>> => {
  const current = new Set(rows.map((row) => String(row.id)));
  const earlier = await listAutoOutbox({
    db,
    treeId: tree.id,
    states: ['accepted'],
    kinds: ['user'],
  });
  return earlier.flatMap((row): ReadonlyArray<string> =>
    !current.has(String(row.id)) &&
    isUserPayload(row.payload) &&
    (row.payload.origin === 'permission' || row.payload.origin === 'answers')
      ? givenTextsOf({ payload: row.payload })
      : [],
  );
};

const changedPathsOf = ({
  delegations,
}: Pick<DigestParams, 'delegations'>): ReadonlyArray<string> =>
  delegations.flatMap(
    (delegation) =>
      storedResultOf({ value: delegation.result })
        ?.verified.changedFiles.filter((file) => file.ownership === 'attempt')
        .map((file) => file.path) ?? [],
  );

const earlierReportsOf = async ({
  db,
  tree,
  rows,
}: BodiesParams): Promise<ReadonlyArray<DeliveryArtifactBody>> => {
  const current = resultArtifactIds({ rows });
  const ledger = await listAutoArtifactLedger({ db, treeId: tree.id });
  return ledger
    .filter(
      (row) =>
        row.status === 'active' &&
        !current.includes(row.artifact.artifactId) &&
        !isLeadPlanOwner({ ownerDelegationId: row.artifact.ownerDelegationId }),
    )
    .map((row) => ({
      id: row.artifact.artifactId,
      kind: row.artifact.kind,
      title: row.title,
      revision: row.revision,
      body: row.sourceText,
    }));
};

type CurrentChangeParams = {
  readonly payload: unknown;
  readonly entries: ReadonlyArray<AutoLedgerEntry>;
};

const withCurrentChange = ({ payload, entries }: CurrentChangeParams): unknown => {
  if (!isUserPayload(payload)) {
    return payload;
  }
  const { explicitChange, waitingPlan } = payload.facts;
  const isChangeCurrent =
    explicitChange == null ||
    entries.some(
      (entry) =>
        entry.artifactId === explicitChange.artifactId &&
        entry.revision === explicitChange.baseRevision,
    );
  const isWaitingCurrent =
    waitingPlan == null ||
    entries.some(
      (entry) =>
        entry.artifactId === waitingPlan.artifactId &&
        entry.revision === waitingPlan.revision &&
        entry.status === 'active' &&
        entry.approval !== 'approved',
    );
  if (isChangeCurrent && isWaitingCurrent) {
    return payload;
  }
  return {
    ...payload,
    facts: {
      ...payload.facts,
      ...(isChangeCurrent ? {} : { explicitChange: null }),
      ...(isWaitingCurrent ? {} : { waitingPlan: null }),
    },
  };
};

export const buildDeliveryMessage = async ({
  db,
  tree,
  rows,
  mounts,
  branchLines = '',
  pullRequests = [],
  finishedIds = [],
  askCalls = new Map(),
  userActsLine = '',
  nowMs,
}: BuildDeliveryMessageParams): Promise<ReadonlyArray<LeadDeliveryPart>> => {
  const entries = await treeArtifacts({ db, treeId: tree.id });
  const budget = await treeBudget({
    db,
    treeId: tree.id,
    turnReservedUsd: AUTO_TURN_CEILING_USD,
  });
  const delegations = await listAutoDelegations({ db, treeId: tree.id });
  const digest = await digestDelegations({ db, delegations, askCalls, nowMs });
  const bodies = await artifactBodies({ db, tree, rows });
  const waiting = await waitingReturnsOf({ db, tree, askCalls });
  const exchanges = await leadExchangesOf({ db, tree, rows });
  const attachments = await readAttachmentLedger({ db, tree, extraRows: rows });
  return buildDeliveryParts({
    waiting,
    exchangesBlock: leadExchangesBlockOf({ exchanges }),
    planBlock: await leadPlanBlockOf({ db, tree, delegations }),
    ledgerBlock: buildArtifactLedgerBlock({
      entries: entries.filter(
        (entry) => !isLeadPlanOwner({ ownerDelegationId: entry.producerDelegationId }),
      ),
      nowMs,
      generation: tree.generation,
    }),
    budgetLine: budget === null ? '' : budget.promptLine,
    mountsLine: `${buildMountsLine({ mounts, finishedIds })}${branchLines}`,
    pullRequestLine: openPullRequestLineOf({ facts: pullRequests }),
    userActsLine,
    level: (await readSessionReach({ db, sessionId: tree.sessionId })).level,
    asksBlock: userAsksBlockOf({ asks: await earlierUserAsksOf({ db, tree, rows }) }),
    answersBlock: answersGivenBlockOf({ answers: await answersGivenOf({ db, tree, rows }) }),
    filesBlock: filesChangedBlockOf({ paths: changedPathsOf({ delegations }) }),
    reportsBlock: reportsBlockOf({ reports: await earlierReportsOf({ db, tree, rows }) }),
    digestBlock: buildStateDigest({ delegations: digest, nowMs }),
    openDigestBlock: buildStateDigest({ delegations: digest, nowMs, isOpenOnly: true }),
    artifactsBlock: buildArtifactBodiesBlock({ artifacts: bodies }),
    attachmentsBlock: attachmentsOutlineOf(attachments) ?? '',
    rows: rows.map((row) => ({
      id: row.id,
      payload: withCurrentChange({ payload: row.payload, entries }),
    })),
    childLabels: autoChildLabelsOf({ delegations }),
    runLedgerBlock: await runLedgerBlockOf({
      db,
      tree,
      delegations,
      currentRowIds: rows.map((row) => String(row.id)),
    }),
    isRestart: rows.some((row) => isRestartPayload({ payload: row.payload })),
  });
};
