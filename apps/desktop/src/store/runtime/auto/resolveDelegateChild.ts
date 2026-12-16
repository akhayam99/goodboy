import {
  AUTO_BRIEF_VERSION,
  AUTO_DELEGATION_DEADLINE_MINUTES,
  autoNeedRefusalOf,
  composeBranchFacts,
  composeBriefDecisions,
  composeDelegationKickoff,
  delegationDepthOf,
  roleFitOf,
  roleHasCapability,
  roleNarrowerMessage,
  sameBriefRelaunchRefusalOf,
  isAutoSubstepRole,
  substepLinkOf,
  type AutoDelegationRole,
  type AdmissionSubstep,
  type DelegateChildSpec,
  type PickableMount,
} from '@goodboy/core/auto';
import {
  getPausedAutoDelegationOfQuestion,
  listAutoDelegations,
  listSessionDecisions,
  type AutoDelegation,
  type AutoTree,
} from '@goodboy/db';
import { brandId, type AgentId, type AutoAttemptId, type AutoDelegationId } from '@goodboy/types';
import type { AutoContinue } from '../../../features/auto/delegationContinueOf';
import { gatherBranchFacts, mountLabelOf } from './branchFacts/gatherBranchFacts';
import { readAdmissionPermissions } from './admission/readAdmissionPermissions';
import { refusalMountNote } from './mount/refusalMountNote';
import { leadRunFactsOf } from '../runLocks/leadRunFactsOf';
import { pickChildMount } from './pickChildMount';
import { reviewGateRefusalOf } from './reviewGateRefusalOf';
import { movedMountRefusalOf } from './mount/movedMountRefusalOf';
import { restoreRefusalOf } from './mount/restoreRefusalOf';
import type { AgentGrant } from './ports';
import { textFieldOf } from '../../../shared/utils/textFieldOf';
import { storedRoutingOf } from './childRouting/storedRoutingOf';
import { failedStartsOf } from './childRouting/failedStartsOf';
import { notedNoAccessOf } from './childRouting/notedNoAccessOf';
import { retryAgentLockOf } from './childRouting/retryAgentLockOf';
import { stepOfChild } from './plan/stepOfChild';
import { writerFamilyOf } from './childRouting/writerFamilyOf';
import type { AgentVerbContext } from './verbContext';
import type { ResolvedDelegateChild } from './resolveChild/resolvedDelegateChild';
import { inputsOf } from './resolveChild/inputsOf';
import { refuse } from './resolveChild/refuse';
import { reviseTargetOf, type ReviseTarget } from './resolveChild/reviseTargetOf';
import { userWordsOf } from './resolveChild/userWordsOf';
import { latestUserTextOf } from './resolveChild/latestUserTextOf';
import { isModelNamedByUser } from './resolveChild/isModelNamedByUser';
import { isReviewAskedByUser } from './resolveChild/isReviewAskedByUser';

export type ResolveDelegateChildParams = Readonly<{
  ctx: AgentVerbContext;
  grant: AgentGrant;
  tree: AutoTree;
  child: DelegateChildSpec;
  slot: number;
  mounts: ReadonlyArray<PickableMount>;
  retry?: AutoDelegation | null;
  continueWith?: AutoContinue | null;
  chainStep?: string | null;
  isBatchWithWriter?: boolean;
  isProposal?: boolean;
  isConfirmAsked?: boolean;
}>;

type RetryNoteParams = {
  readonly retry: AutoDelegation;
  readonly hasInstructions: boolean;
};

const retryNoteOf = ({ retry, hasInstructions }: RetryNoteParams): string => {
  const ended = `The earlier attempt ended ${retry.outcome ?? 'without a result'} (${retry.reason ?? 'no reason recorded'}).`;
  if (hasInstructions) {
    return `${ended} Its work is still in this worktree: the commits, the changed files and your earlier report stay. Keep what is already done and follow the new instructions below on top of it. Do not start over.`;
  }
  if (retry.outcome === 'completed') {
    return `${ended} Do the work again from the start of the task below.`;
  }
  return `${ended} Its work is still in this worktree: the commits and the changed files stay. Look at what is already done, keep it, and continue from where it stopped until the task below is done. Do not start over.`;
};

type AutoWordsParams = {
  readonly child: DelegateChildSpec;
  readonly continueWith: AutoContinue | null;
};

const autoWordsOf = ({ child, continueWith }: AutoWordsParams): string =>
  continueWith === null || continueWith.from === 'user' ? child.task : continueWith.text;

type BriefVersionParams = {
  readonly retry: AutoDelegation | null;
};

const briefVersionOf = ({ retry }: BriefVersionParams): number | null => {
  if (retry === null) {
    return AUTO_BRIEF_VERSION;
  }
  const stored = retry.request['briefVersion'];
  return typeof stored === 'number' ? stored : null;
};

const isResolved = (value: ReviseTarget | ResolvedDelegateChild): value is ResolvedDelegateChild =>
  'kind' in value;

type NarrowerFitParams = {
  readonly role: AutoDelegationRole;
  readonly child: DelegateChildSpec;
  readonly revise: ReviseTarget | null;
  readonly retry: AutoDelegation | null;
  readonly continueWith: AutoContinue | null;
};

const narrowerFitOf = ({
  role,
  child,
  revise,
  retry,
  continueWith,
}: NarrowerFitParams): AutoDelegationRole | null => {
  if (role !== 'implementer' || revise !== null || retry !== null || continueWith !== null) {
    return null;
  }
  const fit = roleFitOf({ title: child.title, task: child.task });
  return fit === role ? null : fit;
};

export const resolveDelegateChild = async ({
  ctx,
  grant,
  tree,
  child: given,
  slot,
  mounts,
  retry = null,
  continueWith = null,
  chainStep = null,
  isBatchWithWriter = false,
  isProposal = false,
  isConfirmAsked = false,
}: ResolveDelegateChildParams): Promise<ResolvedDelegateChild> => {
  const revise =
    given.revises === null ? null : await reviseTargetOf({ ctx, tree, child: given, slot });
  if (revise !== null && isResolved(revise)) {
    return revise;
  }
  const role = revise === null ? given.role : revise.role;
  const child = role === 'scout' || given.facts.length === 0 ? given : { ...given, facts: [] };
  if (role === null) {
    return refuse({
      slot,
      code: 'spec_invalid',
      message: '"role" is missing. Set "role" to a role you can hand work to.',
    });
  }
  if (role === 'rewriter') {
    return refuse({
      slot,
      code: 'spec_invalid',
      message:
        'a History rewriter only runs from the History flow of the branch, in a copy that flow prepares, so you cannot start one. Nothing was started. Use an implementer with "publish":{"mode":"force"} for the rewrite: it rewrites the commits on the branch, the tree is checked, a backup is kept and the user is asked to confirm the force push. Each rewritten commit is not checked.',
    });
  }
  const parent =
    child.forQuestion === null
      ? null
      : await getPausedAutoDelegationOfQuestion({
          db: ctx.db,
          treeId: tree.id,
          questionId: child.forQuestion,
        });
  if (child.forQuestion !== null && !isAutoSubstepRole({ role })) {
    return refuse({
      slot,
      code: 'spec_invalid',
      message: `"forQuestion" is for a scout or an investigator, and this child is ${role}. Change "role" or drop "forQuestion". Nothing was started`,
    });
  }
  if (child.forQuestion !== null && revise !== null) {
    return refuse({
      slot,
      code: 'spec_invalid',
      message:
        'a substep is a new piece of work, so "forQuestion" and "revises" cannot go together. Drop one of them. Nothing was started',
    });
  }
  if (child.forQuestion !== null && parent === null) {
    return refuse({
      slot,
      code: 'not_paused',
      message: `no agent is waiting on question ${child.forQuestion}. Use the id of a question an agent asked, or drop "forQuestion". Nothing was started`,
    });
  }
  const substep: AdmissionSubstep | null =
    child.forQuestion === null || parent === null
      ? null
      : { parentDelegationId: parent.id, questionId: child.forQuestion };
  if (child.publish !== null && !roleHasCapability({ role, capability: 'pushBranch' })) {
    return refuse({
      slot,
      code: 'spec_invalid',
      message: `"publish" is for an implementer or a CI fixer: they commit work that can be pushed. Drop "publish" from this ${role} child, or send it to an implementer. Nothing was started`,
    });
  }
  if (child.isMergeAsked && role !== 'scribe') {
    return refuse({
      slot,
      code: 'spec_invalid',
      message: `"merge" is for the scribe that opens the pull request. Drop "merge" from this ${role} child. Nothing was started`,
    });
  }
  const fit = narrowerFitOf({ role, child, revise, retry, continueWith });
  if (fit !== null && child.roleReason === null) {
    return refuse({
      slot,
      code: 'role_narrower',
      message: roleNarrowerMessage({ fit, chosen: role }),
    });
  }
  const userText =
    child.isUserAsked || child.model !== null ? await latestUserTextOf({ ctx, tree }) : null;
  const isModelNamed = isModelNamedByUser({ child, userText });
  const isReviewExempt = isReviewAskedByUser({ child, userText }) || isModelNamed;
  const retriedModel = retry?.request['namedModel'];
  const namedModel = isModelNamed
    ? child.model
    : typeof retriedModel === 'string'
      ? retriedModel
      : null;
  if (
    role === 'reviewer' &&
    revise === null &&
    retry === null &&
    continueWith === null &&
    !isReviewExempt
  ) {
    const review = await reviewGateRefusalOf({
      ctx,
      tree,
      sessionId: grant.sessionId,
      isBatchWithWriter,
      task: child.task,
      mountId: child.mount,
      mounts,
    });
    if (review !== null) {
      return refuse({ slot, code: 'review_small', message: review });
    }
  }
  const needRefusal =
    revise === null
      ? autoNeedRefusalOf({
          role,
          texts: [autoWordsOf({ child, continueWith }), child.doneWhen ?? '', child.expected ?? ''],
        })
      : null;
  if (needRefusal !== null) {
    return refuse({ slot, code: 'role_lacks_shell', message: needRefusal });
  }
  const step = await stepOfChild({
    ctx,
    tree,
    step: child.step,
    artifactIds: child.artifactIds,
    isRetry: retry !== null,
  });
  if (step.kind === 'refused') {
    return refuse({ slot, code: 'spec_invalid', message: step.message });
  }
  const stepNumber = child.step ?? chainStep;
  const { addProject } = await readAdmissionPermissions({ db: ctx.db, treeId: tree.id });
  const picked = await pickChildMount({
    canRestore: retry !== null,
    ports: ctx.ports,
    addProject,
    sessionId: grant.sessionId,
    role,
    requested: child.mount ?? revise?.producerMountId ?? null,
    mounts,
    primaryMountId: tree.primaryMountId,
    task: child.task,
  });
  if (picked.kind === 'restore_failed') {
    return { kind: 'refused', refusal: restoreRefusalOf({ slot, picked }) };
  }
  if (picked.kind === 'refused') {
    const mount =
      picked.code === 'mount_missing'
        ? await refusalMountNote({
            ports: ctx.ports,
            sessionId: grant.sessionId,
            requested: child.mount,
            reason: child.reason,
          })
        : null;
    return refuse({ slot, code: picked.code, message: picked.message, mount });
  }
  const moved = movedMountRefusalOf({ slot, retry, mount: picked.mount });
  if (moved !== null) {
    return { kind: 'refused', refusal: moved };
  }
  const gathered =
    child.facts.length === 0
      ? null
      : await gatherBranchFacts({
          ports: ctx.ports,
          sessionId: grant.sessionId,
          mounts,
          mountIds: child.facts,
        });
  if (gathered !== null && gathered.kind === 'unknown_mount') {
    return refuse({
      slot,
      code: 'mount_missing',
      message: `"facts" names ${gathered.mountId}, which is not a mount of this conversation. Use a mount id from the mounts list, or drop "facts". Nothing was started`,
    });
  }
  const decisions =
    child.decisions.length === 0
      ? null
      : composeBriefDecisions({
          ids: child.decisions,
          rows: await listSessionDecisions({ db: ctx.db, sessionId: grant.sessionId }),
        });
  const briefVersion = briefVersionOf({ retry });
  const inputs = await inputsOf({ ctx, tree, artifactIds: child.artifactIds });
  const words = revise === null ? null : await userWordsOf({ ctx, tree, rowIds: child.changeFrom });
  const producerRouting = revise?.producerRouting ?? {};
  const lead = await leadRunFactsOf({ db: ctx.db, grant, tree, role });
  const writerFamily = await writerFamilyOf({ ctx, tree, role, inputs: inputs.refs });
  const failedStarts = await failedStartsOf({ ctx, tree, role });
  const notedNoAccess = await notedNoAccessOf({ ctx, tree });
  const routing = await ctx.ports.resolveRouting({
    sessionId: grant.sessionId,
    role,
    fields: {
      provider:
        child.provider ?? textFieldOf({ source: producerRouting, key: 'provider' }) ?? undefined,
      model:
        namedModel ??
        child.model ??
        textFieldOf({ source: producerRouting, key: 'model' }) ??
        undefined,
      effort: child.effort ?? textFieldOf({ source: producerRouting, key: 'effort' }) ?? undefined,
      taskType: child.taskType ?? undefined,
      difficulty: child.difficulty ?? undefined,
      modelReason: child.modelReason ?? undefined,
    },
    promptText: revise === null ? child.task : [child.task, ...(words?.words ?? [])].join('\n'),
    stepLock: lead.stepLock,
    agentLock: retryAgentLockOf({ retry, continueWith }),
    writerFamily,
    failedStarts,
    ...(child.ignoredEffort !== undefined && { ignoredEffort: child.ignoredEffort }),
    ...(namedModel !== null && { isModelNamed: true }),
    ...(notedNoAccess.length > 0 && { notedNoAccess }),
  });
  if (routing.kind === 'blocked') {
    return refuse({ slot, code: routing.code, message: routing.message });
  }
  const mount = picked.mount;
  if (revise === null && retry === null && continueWith === null && !isProposal) {
    const earlier = await listAutoDelegations({ db: ctx.db, treeId: tree.id });
    const relaunch = sameBriefRelaunchRefusalOf({
      role,
      task: child.task,
      target: { mountId: mount.id, branch: mount.branch },
      earlier: earlier.map((row) => ({
        role: row.role,
        task: row.request['task'],
        target: { mountId: row.target['mountId'], branch: row.target['branch'] },
        isFresh: row.retryOf === null && row.reviseOf === null && !('alternatives' in row.request),
        outcome: row.outcome,
        reason: row.reason,
      })),
    });
    if (relaunch !== null) {
      return refuse({ slot, code: 'same_brief_relaunch', message: relaunch });
    }
  }
  const childAgentId =
    revise === null
      ? (retry?.childAgentId ?? brandId<AgentId>({ value: ctx.ports.newId() }))
      : revise.agentId;
  const kickoff = composeDelegationKickoff({
    role,
    childAgentId,
    task: child.task,
    doneWhen: child.doneWhen,
    expected: child.expected,
    inputs: inputs.bodies,
    revise: revise === null ? null : revise.revise,
    mountLabel: mountLabelOf({ mount }),
    facts: gathered === null ? null : composeBranchFacts({ facts: gathered.facts }),
    decisions,
    retryNote:
      retry === null ? null : retryNoteOf({ retry, hasInstructions: continueWith !== null }),
    instructions: continueWith?.text ?? null,
    guidance: lead.guidance,
    stepLine: step.line,
    isSubstep:
      substep !== null || (retry !== null && substepLinkOf({ request: retry.request }) !== null),
  });
  const nowMs = ctx.now();
  return {
    kind: 'ok',
    input: {
      delegationId: brandId<AutoDelegationId>({ value: ctx.ports.newId() }),
      childAgentId,
      attemptId: brandId<AutoAttemptId>({ value: ctx.ports.newId() }),
      role,
      request: {
        ...(child.title !== null && { title: child.title }),
        task: child.task,
        reason: child.reason,
        ...(child.taskType !== null && { taskType: child.taskType }),
        ...(child.difficulty !== null && { difficulty: child.difficulty }),
        ...(fit !== null &&
          child.roleReason !== null && { roleFit: fit, roleReason: child.roleReason }),
        ...(retry !== null &&
          retry.request['roleFit'] !== undefined &&
          retry.request['roleReason'] !== undefined && {
            roleFit: retry.request['roleFit'],
            roleReason: retry.request['roleReason'],
          }),
        ...(child.shouldConfirm && { confirm: true }),
        ...(namedModel !== null && { namedModel }),
        ...(stepNumber !== null && { step: stepNumber }),
        ...(child.step !== null &&
          step.planRevision !== null && { planRevision: step.planRevision }),
        ...(child.step !== null && step.planChange !== null && { planChange: step.planChange }),
        doneWhen: child.doneWhen,
        expected: child.expected,
        kickoff,
        mountLabel: mountLabelOf({ mount }),
        artifactIds: child.artifactIds,
        ...(child.attachmentNames !== undefined && { attachments: child.attachmentNames }),
        changeFrom: child.changeFrom,
        ...(child.facts.length > 0 && { facts: child.facts }),
        ...(child.decisions.length > 0 && { decisions: child.decisions }),
        ...(briefVersion !== null && { briefVersion }),
        ...(retry !== null &&
          retry.request['parent'] !== undefined && { parent: retry.request['parent'] }),
        ...(parent !== null &&
          substep !== null && {
            parent: {
              delegationId: parent.id,
              questionId: substep.questionId,
              depth: delegationDepthOf({ request: parent.request }) + 1,
            },
          }),
        ...(child.publish !== null && { publish: child.publish }),
        ...(child.isMergeAsked && { merge: true }),
        ...(continueWith !== null && { continueWith }),
      },
      target: {
        mountId: mount.id,
        mountRevision: mount.revision,
        worktreePath: mount.worktreePath,
        branch: mount.branch,
        projectId: mount.projectId,
        mountName: mount.mountName,
        mountSource: picked.source,
        sessionId: grant.sessionId,
        workspaceId: grant.workspaceId,
      },
      routing: storedRoutingOf({ outcome: routing, child, retry, continueWith }),
      reviseOf:
        revise === null
          ? null
          : { artifactId: revise.artifactId, expectedRevision: revise.expectedRevision },
      inputArtifacts: inputs.refs,
      isConfirmForced:
        (isProposal ? isConfirmAsked : child.shouldConfirm) || words?.isAmbiguous === true,
      retryOf: retry?.id ?? null,
      substep,
      deadlineAt: nowMs + AUTO_DELEGATION_DEADLINE_MINUTES * 60_000,
    },
  };
};
