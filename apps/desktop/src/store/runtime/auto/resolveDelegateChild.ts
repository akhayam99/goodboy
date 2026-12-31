import {
  AUTO_BRIEF_VERSION,
  AUTO_DELEGATION_DEADLINE_MINUTES,
  browserActLineOf,
  composeBranchFacts,
  composeBriefDecisions,
  composeDelegationKickoff,
  delegateCardWordsOf,
  delegationDepthOf,
  sameBriefRelaunchRefusalOf,
  substepLinkOf,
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
import { childBrowserOf } from './browser/childBrowserOf';
import { readAdmissionPermissions } from './admission/readAdmissionPermissions';
import { isPlaceMount } from './mount/isPlaceMount';
import { refusalMountNote } from './mount/refusalMountNote';
import { leadRunFactsOf } from '../runLocks/leadRunFactsOf';
import { pickChildMount } from './pickChildMount';
import { reviewGateRefusalOf } from './reviewGateRefusalOf';
import { movedMountRefusalOf } from './mount/movedMountRefusalOf';
import { restoreRefusalOf } from './mount/restoreRefusalOf';
import type { AgentGrant } from './ports';
import { isWindows } from '../../../shared/platform/isWindows';
import { textFieldOf } from '../../../shared/utils/textFieldOf';
import { storedRoutingOf } from './childRouting/storedRoutingOf';
import { failedStartsOf } from './childRouting/failedStartsOf';
import { notedNoAccessOf } from './childRouting/notedNoAccessOf';
import { retryAgentLockOf } from './childRouting/retryAgentLockOf';
import { stepOfChild } from './plan/stepOfChild';
import { writerFamilyOf } from './childRouting/writerFamilyOf';
import type { AgentVerbContext } from './verbContext';
import type { ResolvedDelegateChild } from './resolveChild/resolvedDelegateChild';
import { changedInFolderOf } from './resolveChild/changedInFolderOf';
import { inputsOf } from './resolveChild/inputsOf';
import { refuse } from './resolveChild/refuse';
import { repairedChildOf } from './resolveChild/repairedChildOf';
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
  browserBusyWith?: string | null;
}>;

type RetryNoteParams = {
  readonly isInFolder: boolean;
  readonly retry: AutoDelegation;
  readonly hasInstructions: boolean;
};

const retryNoteOf = ({ isInFolder, retry, hasInstructions }: RetryNoteParams): string => {
  const where = isInFolder ? 'folder' : 'worktree';
  const kept = isInFolder ? 'the changed files' : 'the commits, the changed files';
  const left = isInFolder ? 'the changed files stay' : 'the commits and the changed files stay';
  const ended = `The earlier attempt ended ${retry.outcome ?? 'without a result'} (${retry.reason ?? 'no reason recorded'}).`;
  if (hasInstructions) {
    return `${ended} Its work is still in this ${where}: ${kept} and your earlier report stay. Keep what is already done and follow the new instructions below on top of it. Do not start over.`;
  }
  if (retry.outcome === 'completed') {
    return `${ended} Do the work again from the start of the task below.`;
  }
  return `${ended} Its work is still in this ${where}: ${left}. Look at what is already done, keep it, and continue from where it stopped until the task below is done. Do not start over.`;
};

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
  browserBusyWith = null,
}: ResolveDelegateChildParams): Promise<ResolvedDelegateChild> => {
  const revise =
    given.revises === null ? null : await reviseTargetOf({ ctx, tree, child: given, slot });
  if (revise !== null && isResolved(revise)) {
    return revise;
  }
  const role = revise === null ? given.role : revise.role;
  const notes: string[] = revise === null || revise.note === null ? [] : [revise.note];
  if (role === null) {
    return refuse({
      slot,
      code: 'spec_invalid',
      message: '"role" is missing. Set "role" to a role you can hand work to.',
    });
  }
  const browser = await childBrowserOf({
    ctx,
    tree,
    child: given,
    role,
    retry,
    busyWith: browserBusyWith,
    isUserAsked: continueWith?.from === 'user',
    isAsked: isProposal || given.shouldConfirm,
  });
  if (browser.kind === 'refused') {
    return refuse({ slot, code: browser.code, message: browser.message });
  }
  const browserAsk = browser.kind === 'ready' ? browser.ask : null;
  const lentTabId = browserAsk?.tabId ?? null;
  const withoutFacts =
    role === 'scout' || given.facts.length === 0 ? given : { ...given, facts: [] };
  const repaired = await repairedChildOf({
    ctx,
    tree,
    child: withoutFacts,
    role,
    slot,
    isRevise: revise !== null,
    isRetry: retry !== null,
  });
  const child = repaired.child;
  notes.push(...repaired.notes);
  const parent =
    child.forQuestion === null
      ? null
      : await getPausedAutoDelegationOfQuestion({
          db: ctx.db,
          treeId: tree.id,
          questionId: child.forQuestion,
        });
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
      notes.push(`child ${slot + 1}: ${review}`);
    }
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
  if (isProposal && child.branch !== undefined) {
    return refuse({
      slot,
      code: 'spec_invalid',
      message:
        'a proposal cannot name a "branch": its folder is made when the work starts. Propose without it, then delegate with the "branch" once the user chose',
    });
  }
  const { addProject } = await readAdmissionPermissions({ db: ctx.db, treeId: tree.id });
  const picked = await pickChildMount({
    canRestore: retry !== null,
    ports: ctx.ports,
    addProject,
    sessionId: grant.sessionId,
    role,
    requested: child.mount ?? revise?.producerMountId ?? null,
    ...(child.branch !== undefined && { branch: child.branch }),
    reason: child.reason,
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
  if (picked.note !== undefined) {
    notes.push(`child ${slot + 1}: ${picked.note}`);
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
    isInBrowser: browserAsk !== null,
    ...(child.ignoredEffort !== undefined && { ignoredEffort: child.ignoredEffort }),
    ...(namedModel !== null && { isModelNamed: true }),
    ...(notedNoAccess.length > 0 && { notedNoAccess }),
  });
  if (routing.kind === 'blocked') {
    return refuse({ slot, code: routing.code, message: routing.message });
  }
  const mount = picked.mount;
  const isInFolder = isPlaceMount({ mount });
  const canPublish = !isInFolder;
  if (isInFolder && (child.publish !== null || child.isMergeAsked)) {
    notes.push(
      `child ${slot + 1}: ${mount.mountName ?? 'This project'} is not online, so there is no pull request or branch to change. It works without the push`,
    );
  }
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
      notes.push(`child ${slot + 1}: ${relaunch}`);
    }
  }
  const childAgentId =
    revise === null
      ? (retry?.childAgentId ?? brandId<AgentId>({ value: ctx.ports.newId() }))
      : revise.agentId;
  const factsText = [
    gathered === null ? null : composeBranchFacts({ facts: gathered.facts }),
    mount.setupFact ?? null,
    isInFolder && role === 'reviewer'
      ? changedInFolderOf({
          name: mount.mountName ?? 'this folder',
          changes: await ctx.ports.readSessionChanges({
            sessionId: grant.sessionId,
            placeId: mount.id,
          }),
        })
      : null,
  ]
    .filter((line): line is string => line !== null)
    .join('\n\n');
  const kickoff = composeDelegationKickoff({
    role,
    childAgentId,
    task: child.task,
    doneWhen: child.doneWhen,
    expected: child.expected,
    inputs: inputs.bodies,
    revise: revise === null ? null : revise.revise,
    mountLabel: mountLabelOf({ mount }),
    isInFolder,
    isWindows: isWindows(),
    facts: factsText === '' ? null : factsText,
    decisions,
    retryNote:
      retry === null
        ? null
        : retryNoteOf({ isInFolder, retry, hasInstructions: continueWith !== null }),
    instructions: continueWith?.text ?? null,
    guidance: lead.guidance,
    stepLine: step.line,
    isSubstep:
      substep !== null || (retry !== null && substepLinkOf({ request: retry.request }) !== null),
  });
  const nowMs = ctx.now();
  const delegationId = brandId<AutoDelegationId>({ value: ctx.ports.newId() });
  const browserOffer =
    browser.kind === 'ready' && browser.isStartingAlone
      ? {
          sessionId: grant.sessionId,
          delegationId,
          url: browser.ask.url,
          site: browser.ask.site,
          isCovered: browser.isCovered,
        }
      : null;
  return {
    kind: 'ok',
    notes,
    browserOffer,
    input: {
      delegationId,
      childAgentId,
      attemptId: brandId<AutoAttemptId>({ value: ctx.ports.newId() }),
      role,
      request: {
        ...(child.title !== null && { title: child.title }),
        ...delegateCardWordsOf({ raw: child }),
        task: child.task,
        reason: child.reason,
        ...(child.taskType !== null && { taskType: child.taskType }),
        ...(child.difficulty !== null && { difficulty: child.difficulty }),
        ...(child.shouldConfirm && { confirm: true }),
        ...(namedModel !== null && { namedModel }),
        ...(stepNumber !== null && { step: stepNumber }),
        ...(child.step !== null &&
          step.planRevision !== null && { planRevision: step.planRevision }),
        ...(child.step !== null && step.planChange !== null && { planChange: step.planChange }),
        doneWhen: child.doneWhen,
        expected: child.expected,
        kickoff:
          browserAsk === null || lentTabId === null
            ? kickoff
            : `${kickoff}\n\n${browserActLineOf({ tabId: lentTabId, site: browserAsk.site, isWindows: isWindows() })}`,
        ...(browserAsk !== null && {
          browser: {
            url: browserAsk.url,
            site: browserAsk.site,
            ...(lentTabId !== null && { tabId: lentTabId }),
          },
        }),
        mountLabel: mountLabelOf({ mount }),
        ...(child.branch !== undefined && { branch: child.branch }),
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
        ...(canPublish && child.publish !== null && { publish: child.publish }),
        ...(canPublish && child.isMergeAsked && { merge: true }),
        ...(child.isMore === true && { more: true }),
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
        (isProposal ? isConfirmAsked : child.shouldConfirm) ||
        words?.isAmbiguous === true ||
        (browserAsk !== null && lentTabId === null),
      retryOf: retry?.id ?? null,
      substep,
      deadlineAt: nowMs + AUTO_DELEGATION_DEADLINE_MINUTES * 60_000,
    },
  };
};
