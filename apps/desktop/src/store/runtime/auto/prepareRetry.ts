import {
  AUTO_REFUSAL_TEXT,
  AUTO_TREE_LIMITS,
  browserAskOf,
  isSecondNotOk,
  delegateCardWordsOf,
  parseAutoDelegationRole,
  publishOfRequest,
  type DelegateChildSpec,
} from '@goodboy/core/auto';
import {
  getAutoArtifactVersionOfAttempt,
  getAutoDelegation,
  listAutoAttemptsOfDelegation,
  listAutoDelegations,
  readAutoArtifactLiveState,
  type AutoDelegation,
  type AutoTree,
} from '@goodboy/db';
import { brandId, type ArtifactId, type AutoDelegationId } from '@goodboy/types';
import type { AutoContinue, AutoContinueSource } from '../../../features/auto/delegationContinueOf';
import { openAskRefusalOf } from './asks/openAskRefusalOf';
import { isStartFailure } from './childRouting/isStartFailure';
import type { ChildRefusal } from './resolveChild/resolvedDelegateChild';
import { rebriefCountOf, type RebriefLink } from './returns/rebriefCountOf';
import { latestOfChainOf } from './returns/latestOfChainOf';
import { lineageOf } from './returns/lineageOf';
import { returnCountOf } from './returns/returnCountOf';
import { targetRefusalOf } from './returns/targetRefusalOf';
import { textFieldOf } from '../../../shared/utils/textFieldOf';
import { isTurnFailureReason } from '../../slices/turn/turnFailure/isTurnFailureReason';
import type { AgentVerbContext } from './verbContext';

export type RecoveredRevise = Readonly<{
  delegationId: string;
  artifactId: string;
  revision: number;
  result: unknown;
}>;

export type PreparedRetry =
  | Readonly<{
      kind: 'resolve';
      child: DelegateChildSpec;
      original: AutoDelegation;
      continueWith: AutoContinue | null;
      note: string | null;
    }>
  | Readonly<{ kind: 'recovered'; recovery: RecoveredRevise }>
  | Readonly<{ kind: 'refused'; refusal: ChildRefusal }>;

export type PrepareRetryParams = Readonly<{
  ctx: AgentVerbContext;
  tree: AutoTree;
  child: DelegateChildSpec;
  slot: number;
  batchRetries: ReadonlySet<string>;
  batchRebriefs: ReadonlyArray<RebriefLink>;
  isConfirmGated: boolean;
  from?: AutoContinueSource;
  isPermissionRetry?: boolean;
  declinedIds?: ReadonlySet<string>;
}>;

type TextParams = {
  readonly source: Readonly<Record<string, unknown>>;
  readonly key: string;
};

const listOf = ({ source, key }: TextParams): ReadonlyArray<string> => {
  const value = source[key];
  return Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === 'string')
    : [];
};

type RefuseParams = {
  readonly slot: number;
  readonly code: ChildRefusal['code'];
  readonly message: string;
};

const refuse = ({ slot, code, message }: RefuseParams): PreparedRetry => ({
  kind: 'refused',
  refusal: { slot, code, message },
});

type RecoveryParams = {
  readonly ctx: AgentVerbContext;
  readonly original: AutoDelegation;
  readonly artifactId: ArtifactId;
};

const committedVersionOf = async ({
  ctx,
  original,
  artifactId,
}: RecoveryParams): Promise<RecoveredRevise | null> => {
  const attempts = await listAutoAttemptsOfDelegation({ db: ctx.db, delegationId: original.id });
  for (const attempt of attempts) {
    const version = await getAutoArtifactVersionOfAttempt({
      db: ctx.db,
      artifactId,
      attemptId: attempt.id,
    });
    if (version !== null) {
      return {
        delegationId: original.id,
        artifactId,
        revision: version.revision,
        result: original.result,
      };
    }
  }
  return null;
};

type RetryRouteParams = {
  readonly ctx: AgentVerbContext;
  readonly original: AutoDelegation;
  readonly child: DelegateChildSpec;
};

type RetryRoute = Pick<DelegateChildSpec, 'provider' | 'model' | 'effort'>;

const NO_ROUTE: RetryRoute = { provider: null, model: null, effort: null };

const retryRouteOf = async ({ ctx, original, child }: RetryRouteParams): Promise<RetryRoute> => {
  const routing = isTurnFailureReason({ reason: original.reason }) ? {} : original.routing;
  const asked: RetryRoute = {
    provider: child.provider ?? textFieldOf({ source: routing, key: 'provider' }),
    model: child.model ?? textFieldOf({ source: routing, key: 'model' }),
    effort: child.effort ?? textFieldOf({ source: routing, key: 'effort' }),
  };
  const attempts = await listAutoAttemptsOfDelegation({ db: ctx.db, delegationId: original.id });
  const latest = attempts[attempts.length - 1];
  if (latest === undefined || !isStartFailure({ endReason: latest.endReason })) {
    return asked;
  }
  const failed = textFieldOf({ source: original.routing, key: 'provider' });
  return asked.provider === failed ? NO_ROUTE : asked;
};

type RetryAttachmentsParams = {
  readonly child: DelegateChildSpec;
  readonly original: AutoDelegation;
};

const retryAttachmentsOf = ({
  child,
  original,
}: RetryAttachmentsParams): { readonly attachmentNames?: ReadonlyArray<string> } => {
  if (child.attachmentNames !== undefined) {
    return { attachmentNames: child.attachmentNames };
  }
  return Array.isArray(original.request['attachments'])
    ? { attachmentNames: listOf({ source: original.request, key: 'attachments' }) }
    : {};
};

export const prepareRetry = async ({
  ctx,
  tree,
  child,
  slot,
  batchRetries,
  batchRebriefs,
  isConfirmGated,
  from = 'auto',
  isPermissionRetry = false,
  declinedIds,
}: PrepareRetryParams): Promise<PreparedRetry> => {
  if (child.retryOf === null) {
    return refuse({ slot, code: 'spec_invalid', message: 'a retry names no earlier agent' });
  }
  const named = await getAutoDelegation({
    db: ctx.db,
    delegationId: brandId<AutoDelegationId>({ value: child.retryOf }),
  });
  if (named === null || named.treeId !== tree.id) {
    return refuse({
      slot,
      code: 'delegation_unknown',
      message: 'that agent does not belong to this conversation',
    });
  }
  const siblings = (await listAutoDelegations({ db: ctx.db, treeId: tree.id })).filter(
    ({ id }) => declinedIds?.has(id) !== true,
  );
  const chain =
    from === 'user'
      ? ({ kind: 'latest', delegation: named } as const)
      : latestOfChainOf({ delegation: named, delegations: siblings });
  if (chain.kind === 'fork') {
    return refuse({
      slot,
      code: 'retry_unavailable',
      message: `that task was split into ${chain.branches.map((branch) => branch.id).join(', ')}: name the one you mean`,
    });
  }
  const original = chain.delegation;
  const note =
    original.id === named.id
      ? null
      : `child ${slot + 1}: ${named.id} was an earlier agent of that task, so its latest agent ${original.id} was continued`;
  if (original.state !== 'settled') {
    return refuse({
      slot,
      code: 'retry_unavailable',
      message:
        original.id === named.id
          ? 'that agent has not finished, so there is nothing to retry yet'
          : `the latest agent of that task, ${original.id}, is still working: wait for its result, then continue it`,
    });
  }
  if (
    batchRetries.has(original.id) ||
    siblings.some((other) => other.retryOf === original.id && other.state !== 'settled')
  ) {
    return refuse({
      slot,
      code: 'retry_unavailable',
      message: 'that agent is already being retried',
    });
  }
  const isPerson = from === 'user';
  const targetRefusal = isPerson
    ? null
    : (targetRefusalOf({ target: original, delegations: siblings, slot }) ??
      (await openAskRefusalOf({
        ctx,
        tree,
        delegation: original,
        delegations: siblings,
        slot,
      })));
  if (targetRefusal !== null) {
    return { kind: 'refused', refusal: targetRefusal };
  }
  if (
    !isConfirmGated &&
    (!isPerson || isPermissionRetry) &&
    returnCountOf({ delegation: original, delegations: siblings }) >
      AUTO_TREE_LIMITS.returnsPerDelegation
  ) {
    return refuse({ slot, code: 'return_limit', message: AUTO_REFUSAL_TEXT.return_limit });
  }
  if (
    !isConfirmGated &&
    !isPerson &&
    isSecondNotOk({
      lineage: lineageOf({
        delegation: original,
        delegations: siblings,
        shouldFollowReplaces: false,
      }).map((row) => ({
        role: row.role,
        request: row.request,
        outcome: isTurnFailureReason({ reason: row.reason }) ? null : row.outcome,
        result: row.result,
      })),
    })
  ) {
    return refuse({ slot, code: 'second_not_ok', message: AUTO_REFUSAL_TEXT.second_not_ok });
  }
  const continueWith: AutoContinue | null = child.task === '' ? null : { from, text: child.task };
  if (
    !isConfirmGated &&
    continueWith?.from === 'auto' &&
    rebriefCountOf({ delegation: original, delegations: [...siblings, ...batchRebriefs] }) + 1 >
      AUTO_TREE_LIMITS.rebriefsPerTask
  ) {
    return refuse({
      slot,
      code: 'task_rebrief_limit',
      message: AUTO_REFUSAL_TEXT.task_rebrief_limit,
    });
  }
  const artifactId =
    original.reviseOf === null ? null : brandId<ArtifactId>({ value: original.reviseOf });
  if (artifactId !== null) {
    const recovery = await committedVersionOf({ ctx, original, artifactId });
    if (recovery !== null) {
      return { kind: 'recovered', recovery };
    }
  }
  const role = parseAutoDelegationRole({ role: original.role });
  if (role === null) {
    return refuse({
      slot,
      code: 'role_unknown',
      message: 'the earlier agent had no role that can be handed work',
    });
  }
  let revises: DelegateChildSpec['revises'] = null;
  if (artifactId !== null) {
    const live = await readAutoArtifactLiveState({ db: ctx.db, artifactId });
    if (live === null) {
      return refuse({
        slot,
        code: 'artifact_unknown',
        message: 'the artifact of the earlier revise is gone',
      });
    }
    revises = { artifactId, expectedRevision: live.revision };
  }
  const browser = child.browser ?? browserAskOf({ request: original.request })?.url;
  const synthetic: DelegateChildSpec = {
    role: revises === null ? role : null,
    title: textFieldOf({ source: original.request, key: 'title' }),
    ...delegateCardWordsOf({ raw: child.task === '' ? original.request : child }),
    task: textFieldOf({ source: original.request, key: 'task' }) ?? '',
    reason: child.reason,
    roleReason: null,
    ...(await retryRouteOf({ ctx, original, child })),
    modelReason: child.modelReason,
    taskType: null,
    difficulty: null,
    doneWhen: textFieldOf({ source: original.request, key: 'doneWhen' }),
    expected: textFieldOf({ source: original.request, key: 'expected' }),
    artifactIds: listOf({ source: original.request, key: 'artifactIds' }),
    mount: textFieldOf({ source: original.target, key: 'mountId' }),
    revises,
    ...retryAttachmentsOf({ child, original }),
    changeFrom: listOf({ source: original.request, key: 'changeFrom' }),
    publish: publishOfRequest({ request: original.request }),
    facts: listOf({ source: original.request, key: 'facts' }),
    decisions: listOf({ source: original.request, key: 'decisions' }),
    forQuestion: null,
    retryOf: original.id,
    replaces: null,
    shouldConfirm: child.shouldConfirm || original.request['confirm'] === true,
    isMergeAsked: original.request['merge'] === true,
    isUserAsked: false,
    step: textFieldOf({ source: original.request, key: 'step' }),
    ...(browser !== undefined && { browser }),
  };
  return { kind: 'resolve', child: synthetic, original, continueWith, note };
};
