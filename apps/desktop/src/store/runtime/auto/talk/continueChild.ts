import { isParkedOnPage } from '../browser/isParkedOnPage';
import {
  AUTO_BLOCK_TEXT,
  admissionChildRefusals,
  autoRefusalUserReason,
  autoRemainingForGates,
  browserAskOf,
  type AdmissionChild,
  type AdmissionSnapshot,
  type AutoRefusalCode,
  type DelegateChildSpec,
} from '@goodboy/core/auto';
import {
  AUTO_USD_EPSILON,
  autoAdmissionArtifactAbort,
  autoContinueTreeStatement,
  getAutoTree,
  getLatestAutoDelegationOfChild,
  insertAutoDelegationStatement,
  insertAutoReservationStatement,
  listAutoDelegations,
  readAutoTreeSpend,
  type AutoDelegation,
  type AutoTree,
} from '@goodboy/db';
import {
  brandId,
  type AgentId,
  type AutoBatchId,
  type AutoDelegationId,
  type AutoRequestId,
  type AutoReservationId,
  type AutoTreeId,
} from '@goodboy/types';
import type { AutoContinueSource } from '../../../../features/auto/delegationContinueOf';
import { browserJobOf } from '../browser/browserJobOf';
import { takeOverBrowser } from '../browser/takeOverBrowser';
import { textFieldOf } from '../../../../shared/utils/textFieldOf';
import { admissionStateOf } from '../admission/admissionStateOf';
import { inputArtifactStatementsOf } from '../admission/inputArtifactStatementsOf';
import { readAdmissionSnapshot } from '../admission/readAdmissionSnapshot';
import { dropHeldRowsStatements } from '../asks/dropHeldRowsStatements';
import { closeLeftAsks } from '../asks/closeLeftAsks';
import { isAskTakenOver } from '../asks/isAskTakenOver';
import { isPlaceLost } from '../asks/isPlaceLost';
import { openAsksOf } from '../asks/openAsksOf';
import { proposalsOver } from '../asks/proposalsOver';
import { retryBlockedTree } from '../blocked/retryBlockedTree';
import { prepareRetry } from '../prepareRetry';
import { declineStatementsOf } from '../proposals/declineStatementsOf';
import type { RestorableMount } from '../mount/restoreRefusalOf';
import { resolveDelegateChild } from '../resolveDelegateChild';
import type { SleepParams } from '../startDeliveredTurn';
import type { AgentVerbContext } from '../verbContext';
import { delegationDeliveryIdOf } from './delegationDeliveryIdOf';

export type ContinueChildParams = Readonly<{
  ctx: AgentVerbContext;
  childAgentId: AgentId;
  text: string;
  from: AutoContinueSource;
  sleep: (params: SleepParams) => Promise<void>;
  hasFiles?: boolean;
  isBusy?: boolean;
  deliveryId?: string;
  settleWaitMs?: number;
  permissionOnceAllows?: ReadonlyArray<string>;
  isPermissionAnswer?: boolean;
}>;

export type ContinueChildOutcome =
  | Readonly<{ kind: 'continued'; treeId: AutoTreeId; delegationId: AutoDelegationId }>
  | Readonly<{ kind: 'working'; delegationId: AutoDelegationId }>
  | Readonly<{ kind: 'plain' }>
  | Readonly<{
      kind: 'refused';
      code: string;
      message: string;
      restore?: RestorableMount;
    }>;

const SETTLE_WAIT_MS = 30_000;
const SETTLE_POLL_MS = 250;
const ABORT_DELEGATION = 'continue_delegation';
const ABORT_PROPOSAL = 'continue_proposal';
const DECLINED_REASON = 'declined';
const ABORT_ARTIFACT = autoAdmissionArtifactAbort({ slot: 0 });

const PLAIN: ContinueChildOutcome = { kind: 'plain' };

const LIVE_PHASES_OFF: ReadonlyArray<AutoTree['phase']> = ['finished', 'stopping', 'stopped'];

const STOP_OUTCOMES: ReadonlyArray<AutoDelegation['outcome']> = ['stopped', 'timed_out'];

type DelegationParams = {
  readonly delegation: AutoDelegation;
};

const isEndedByStop = ({ delegation }: DelegationParams): boolean =>
  delegation.isStopping || STOP_OUTCOMES.includes(delegation.outcome);

const PAUSED_MESSAGE =
  'This agent asked the Lead a question and waits for the answer. Your message goes on once the Lead answers it.';

const ON_PAGE_MESSAGE =
  'This agent waits for your answer about the page. It goes on once you answer.';

const BLOCKED_MESSAGE = 'The Lead is blocked. Retry the Lead, then write to this agent again.';

const REVISE_MESSAGE =
  "This agent rewrites an artifact for the Lead. Ask the Lead for the change, and it'll pass it on.";

const FILES_MESSAGE =
  'An agent the Lead started takes text in a message, not files yet. Send the text alone.';

const BUSY_MESSAGE = `${AUTO_BLOCK_TEXT.budget} Raise limit, then write to this agent again.`;

const OVER_MESSAGE = 'This run is over, so this request is closed.';

const SUPERSEDED_MESSAGE = 'A later attempt took over from this agent, so this request is closed.';

const PLACE_LOST_MESSAGE =
  'The folder this agent worked in is gone, so this request is closed. The Lead hears that the work stopped.';

const RETRY_MESSAGE = 'The Lead could not take your message just now. Send it again.';

const REASON_OF = {
  auto: 'The Lead continues this agent with new instructions.',
  'auto-message': 'The Lead sent this agent a message while it worked.',
  user: 'The user wrote to this agent.',
} as const satisfies Readonly<Record<AutoContinueSource, string>>;

type RefusedParams = {
  readonly code: string;
  readonly message: string;
  readonly restore?: RestorableMount;
};

const continueRefused = ({ code, message, restore }: RefusedParams): ContinueChildOutcome => ({
  kind: 'refused',
  code,
  message,
  ...(restore === undefined ? {} : { restore }),
});

type LatestParams = {
  readonly ctx: AgentVerbContext;
  readonly childAgentId: AgentId;
  readonly isPermissionAnswer: boolean;
};

const latestDelegationOf = async ({
  ctx,
  childAgentId,
  isPermissionAnswer,
}: LatestParams): Promise<AutoDelegation | null> => {
  const latest = await getLatestAutoDelegationOfChild({ db: ctx.db, childAgentId });
  if (latest === null || !isPermissionAnswer || latest.state !== 'awaiting_confirm') {
    return latest;
  }
  const rows = await listAutoDelegations({ db: ctx.db, treeId: latest.treeId });
  return (
    rows
      .filter((row) => row.childAgentId === childAgentId && row.state !== 'awaiting_confirm')
      .at(-1) ?? latest
  );
};

type OwnerParams = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly isPermissionAnswer: boolean;
};

const actingOwnerOf = async ({
  ctx,
  tree,
  isPermissionAnswer,
}: OwnerParams): Promise<string | null> => {
  if (await ctx.scheduler.claim({ treeId: tree.id })) {
    return ctx.scheduler.ownerId;
  }
  return isPermissionAnswer
    ? ((await getAutoTree({ db: ctx.db, treeId: tree.id }))?.schedulerOwner ?? null)
    : null;
};

type SettledParams = {
  readonly ctx: AgentVerbContext;
  readonly childAgentId: AgentId;
  readonly sleep: (params: SleepParams) => Promise<void>;
  readonly waitMs: number;
  readonly isPermissionAnswer: boolean;
};

const settledDelegationOf = async ({
  ctx,
  childAgentId,
  sleep,
  waitMs,
  isPermissionAnswer,
}: SettledParams): Promise<AutoDelegation | null> => {
  const deadline = ctx.now() + waitMs;
  let latest = await latestDelegationOf({ ctx, childAgentId, isPermissionAnswer });
  while (latest !== null && latest.state !== 'settled' && latest.state !== 'paused') {
    if (ctx.now() >= deadline) {
      return latest;
    }
    await sleep({ ms: SETTLE_POLL_MS });
    latest = await latestDelegationOf({ ctx, childAgentId, isPermissionAnswer });
  }
  return latest;
};

type DeliveredParams = {
  readonly ctx: AgentVerbContext;
  readonly childAgentId: AgentId;
  readonly deliveryId: string;
};

const deliveredDelegationOf = async ({
  ctx,
  childAgentId,
  deliveryId,
}: DeliveredParams): Promise<AutoDelegation | null> => {
  const latest = await getLatestAutoDelegationOfChild({ db: ctx.db, childAgentId });
  if (latest === null) {
    return null;
  }
  const rows = await listAutoDelegations({ db: ctx.db, treeId: latest.treeId });
  return (
    rows.find(
      (row) =>
        row.childAgentId === childAgentId &&
        delegationDeliveryIdOf({ delegation: row }) === deliveryId,
    ) ?? null
  );
};

type PersonArtifactParams = {
  readonly snapshot: AdmissionSnapshot;
  readonly admission: AdmissionChild;
};

const personArtifactRefusalOf = ({
  snapshot,
  admission,
}: PersonArtifactParams): Readonly<{ code: AutoRefusalCode }> | undefined => {
  const isDiscarded = admission.inputArtifacts.some(
    (ref) =>
      snapshot.artifacts.find((facts) => facts.artifactId === ref.artifactId)?.live?.status ===
      'discarded',
  );
  return isDiscarded ? { code: 'artifact_discarded' } : undefined;
};

type ChildSpecParams = {
  readonly delegation: AutoDelegation;
  readonly text: string;
  readonly from: AutoContinueSource;
};

const childSpecOf = ({ delegation, text, from }: ChildSpecParams): DelegateChildSpec => ({
  role: null,
  title: null,
  task: text,
  reason: REASON_OF[from],
  roleReason: null,
  provider: null,
  model: null,
  effort: null,
  modelReason: null,
  taskType: null,
  difficulty: null,
  doneWhen: null,
  expected: null,
  artifactIds: [],
  mount: null,
  revises: null,
  changeFrom: [],
  publish: null,
  facts: [],
  decisions: [],
  forQuestion: null,
  retryOf: delegation.id,
  replaces: null,
  shouldConfirm: false,
  isMergeAsked: delegation.request['merge'] === true,
  isUserAsked: false,
  step: null,
});

export const continueChild = async ({
  ctx,
  childAgentId,
  text,
  from,
  sleep,
  hasFiles = false,
  isBusy = false,
  deliveryId,
  settleWaitMs = SETTLE_WAIT_MS,
  permissionOnceAllows = [],
  isPermissionAnswer = false,
}: ContinueChildParams): Promise<ContinueChildOutcome> => {
  if (deliveryId !== undefined) {
    const delivered = await deliveredDelegationOf({ ctx, childAgentId, deliveryId });
    if (delivered !== null) {
      return { kind: 'continued', treeId: delivered.treeId, delegationId: delivered.id };
    }
  }
  const delegation = await settledDelegationOf({
    ctx,
    childAgentId,
    sleep,
    waitMs: isBusy ? 0 : settleWaitMs,
    isPermissionAnswer,
  });
  if (delegation === null) {
    return PLAIN;
  }
  if (from === 'auto-message' && isEndedByStop({ delegation })) {
    return PLAIN;
  }
  const found = await getAutoTree({ db: ctx.db, treeId: delegation.treeId });
  if (
    isPermissionAnswer &&
    found !== null &&
    (found.stopState !== 'none' || LIVE_PHASES_OFF.includes(found.phase))
  ) {
    ctx.ports.retireAsks({ sessionId: found.sessionId, agentId: childAgentId });
    return continueRefused({ code: 'tree_over', message: OVER_MESSAGE });
  }
  const rows = await listAutoDelegations({ db: ctx.db, treeId: delegation.treeId });
  if (isPermissionAnswer && found !== null && isAskTakenOver({ delegation, delegations: rows })) {
    ctx.ports.retireAsks({ sessionId: found.sessionId, agentId: childAgentId });
    return continueRefused({ code: 'superseded', message: SUPERSEDED_MESSAGE });
  }
  const isUnblocking = isPermissionAnswer && found?.phase === 'blocked';
  if (isUnblocking) {
    await retryBlockedTree({ ctx, treeId: delegation.treeId });
  }
  const tree = isUnblocking ? await getAutoTree({ db: ctx.db, treeId: delegation.treeId }) : found;
  if (
    tree === null ||
    tree.stopState !== 'none' ||
    LIVE_PHASES_OFF.includes(tree.phase) ||
    tree.generation !== delegation.generation
  ) {
    return PLAIN;
  }
  if (hasFiles) {
    return continueRefused({ code: 'files', message: FILES_MESSAGE });
  }
  if (tree.phase === 'blocked') {
    return continueRefused({ code: 'tree_busy', message: BLOCKED_MESSAGE });
  }
  if (delegation.state === 'paused') {
    const isOnPage = await isParkedOnPage({ db: ctx.db, delegationId: delegation.id });
    return continueRefused({
      code: 'not_running',
      message: isOnPage ? ON_PAGE_MESSAGE : PAUSED_MESSAGE,
    });
  }
  if (delegation.state !== 'settled' || isBusy) {
    return { kind: 'working', delegationId: delegation.id };
  }
  if (delegation.reviseOf !== null) {
    return continueRefused({ code: 'artifact_busy', message: REVISE_MESSAGE });
  }
  const asks = await openAsksOf({ ctx, tree, delegation, delegations: rows });
  if (from === 'auto-message' && asks.length > 0) {
    return { kind: 'working', delegationId: delegation.id };
  }
  const ownerId = await actingOwnerOf({ ctx, tree, isPermissionAnswer });
  if (ownerId === null) {
    return continueRefused({
      code: 'not_owner',
      message: autoRefusalUserReason({ code: 'not_owner' }),
    });
  }
  const proposals = isPermissionAnswer
    ? proposalsOver({ asking: delegation, delegations: rows })
    : [];
  const prepared = await prepareRetry({
    ctx,
    tree,
    child: childSpecOf({ delegation, text, from }),
    slot: 0,
    batchRetries: new Set(),
    batchRebriefs: [],
    isConfirmGated: false,
    from,
    isPermissionRetry: isPermissionAnswer && asks.length === 0,
    declinedIds: new Set(proposals.map(({ id }) => id)),
  });
  if (prepared.kind !== 'resolve') {
    const code = prepared.kind === 'refused' ? prepared.refusal.code : 'retry_unavailable';
    return continueRefused({ code, message: autoRefusalUserReason({ code }) });
  }
  const workspaceId = textFieldOf({ source: delegation.target, key: 'workspaceId' }) ?? '';
  const mounts = await ctx.ports.loadMounts({ sessionId: tree.sessionId });
  const resolved = await resolveDelegateChild({
    ctx,
    grant: {
      agentId: tree.rootAgentId,
      treeId: tree.id,
      generation: tree.generation,
      workspaceId,
      sessionId: tree.sessionId,
      runId: `continue-${ctx.ports.newId()}`,
    },
    tree,
    child: prepared.child,
    slot: 0,
    mounts,
    retry: prepared.original,
    continueWith: prepared.continueWith,
  });
  if (resolved.kind !== 'ok') {
    const { code, message, restore } = resolved.refusal;
    const isNo = permissionOnceAllows.length === 0;
    if (isPermissionAnswer && isPlaceLost({ code, delegation, mounts, isNo })) {
      closeLeftAsks({ ctx, tree, delegation });
      return continueRefused({ code, message: PLACE_LOST_MESSAGE });
    }
    if (restore !== undefined) {
      return continueRefused({ code, message, restore });
    }
    return continueRefused({
      code,
      message: code === 'no_provider' ? message : autoRefusalUserReason({ code }),
    });
  }
  const input = resolved.input;
  const browser = browserAskOf({ request: input.request });
  const isStartConfirmed = from === 'user' && (browser === null || browser.tabId !== null);
  const admission: AdmissionChild = {
    childAgentId: input.childAgentId,
    role: input.role,
    reviseOf: null,
    inputArtifacts: input.inputArtifacts,
    substep: null,
  };
  const snapshot = await readAdmissionSnapshot({
    db: ctx.db,
    treeId: tree.id,
    ownerId,
    nowMs: ctx.now(),
    callerAgentId: tree.rootAgentId,
    expectedGeneration: tree.generation,
    expectedRunId: tree.activeRunId ?? '',
    children: [admission],
    isPlanApprovalRequired: ctx.ports.isPlanApprovalRequired(),
  });
  const artifactRefusal =
    from === 'user'
      ? personArtifactRefusalOf({ snapshot, admission })
      : admissionChildRefusals({ snapshot, tree, children: [admission] })[0];
  if (artifactRefusal !== undefined) {
    return continueRefused({
      code: artifactRefusal.code,
      message: autoRefusalUserReason({ code: artifactRefusal.code }),
    });
  }
  const nowMs = ctx.now();
  const treeStatement = autoContinueTreeStatement({
    treeId: tree.id,
    ownerId,
    nowMs,
    generation: tree.generation,
  });
  const dropped =
    isPermissionAnswer || asks.length > 0
      ? await dropHeldRowsStatements({ db: ctx.db, delegation })
      : [];
  const outcome = await ctx.db.transaction({
    statements: [
      treeStatement,
      ...proposals.flatMap((proposal) =>
        declineStatementsOf({
          delegation: proposal,
          reason: DECLINED_REASON,
          nowMs,
          abortCode: ABORT_PROPOSAL,
        }),
      ),
      ...dropped,
      {
        sql: `SELECT 1 FROM auto_delegations
          WHERE id = ? AND state = 'settled'
            AND NOT EXISTS (
              SELECT 1 FROM auto_delegations AS later
              WHERE later.retry_of = auto_delegations.id AND later.state <> 'settled'
            )`,
        params: [delegation.id],
        abortWhen: 'noRows',
        abortCode: ABORT_DELEGATION,
      },
      ...(from === 'user'
        ? []
        : inputArtifactStatementsOf({
            treeId: tree.id,
            slot: 0,
            role: input.role,
            inputArtifacts: input.inputArtifacts,
            snapshot,
            nowMs,
          })),
      insertAutoDelegationStatement({
        delegation: {
          id: input.delegationId,
          treeId: tree.id,
          generation: tree.generation,
          requestId: brandId<AutoRequestId>({ value: `continue-${input.delegationId}` }),
          requestHash: input.delegationId,
          batchId: brandId<AutoBatchId>({ value: ctx.ports.newId() }),
          slot: 0,
          childAgentId: input.childAgentId,
          firstAttemptId: input.attemptId,
          role: input.role,
          request: {
            ...input.request,
            ...(deliveryId !== undefined && { deliveryId }),
            ...(permissionOnceAllows.length > 0 && { permissionOnceAllows }),
            ...(isPermissionAnswer && { isPermissionRetry: true }),
            isStartConfirmed,
            capture: { mode: 'new' },
            inputArtifacts: input.inputArtifacts.map((ref) => ({
              artifactId: ref.artifactId,
              revision: ref.revision,
              contentHash: null,
            })),
          },
          target: input.target,
          routing: input.routing,
          state: isStartConfirmed
            ? 'accepted'
            : admissionStateOf({
                permissions: snapshot.permissions,
                role: input.role,
                isConfirmForced: input.isConfirmForced,
              }),
          retryOf: delegation.id,
          reviseOf: null,
          baseRevision: null,
          isAdopted: false,
          spawnedByRunId: null,
          deadlineAt: input.deadlineAt,
          nowMs,
        },
      }),
      insertAutoReservationStatement({
        id: brandId<AutoReservationId>({ value: `reservation-${input.attemptId}` }),
        treeId: tree.id,
        ownerKind: 'attempt',
        ownerId: input.attemptId,
        reservedUsd: 0,
        nowMs,
      }),
    ],
  });
  if (outcome.status === 'aborted') {
    if (outcome.abortCode === treeStatement.abortCode) {
      const spend = await readAutoTreeSpend({ db: ctx.db, treeId: tree.id });
      const isSpent = spend?.capUsd != null && autoRemainingForGates({ spend }) <= AUTO_USD_EPSILON;
      return continueRefused({
        code: 'tree_busy',
        message: isSpent ? BUSY_MESSAGE : RETRY_MESSAGE,
      });
    }
    if (outcome.abortCode === ABORT_DELEGATION || outcome.abortCode === ABORT_PROPOSAL) {
      return { kind: 'working', delegationId: delegation.id };
    }
    if (outcome.abortCode === ABORT_ARTIFACT) {
      return continueRefused({
        code: 'artifact_busy',
        message: autoRefusalUserReason({ code: 'artifact_busy' }),
      });
    }
    throw new Error(`Auto continue aborted on ${outcome.abortCode}`);
  }
  const job = browserJobOf({
    id: input.delegationId,
    request: input.request,
    offer: resolved.browserOffer,
  });
  if (job !== null) {
    await takeOverBrowser({ ctx, treeId: tree.id, job });
  }
  return { kind: 'continued', treeId: tree.id, delegationId: input.delegationId };
};
