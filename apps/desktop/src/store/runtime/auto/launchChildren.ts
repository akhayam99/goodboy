import {
  composeAnswerKickoff,
  composeCloseNudgeKickoff,
  composeFailoverKickoff,
  isAutoProviderResuming,
  isAutoWriterRole,
  launchGuardBriefOf,
  MODEL_REFUSAL,
  NO_CLOSING_REASON,
  storedLaunchGuardOf,
  type AutoDelegationRole,
} from '@goodboy/core/auto';
import {
  getAutoAttempt,
  getAutoDelegation,
  getAutoTree,
  listAutoAttemptsOfDelegation,
  listOpenAutoDelegations,
  mergeAutoAttemptBaselineStatement,
  type AutoAttempt,
  type AutoDelegation,
  type AutoTree,
} from '@goodboy/db';
import type { MessageAttachment } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { AGENT_NOT_CREATED_REASON } from '../../../features/auto/agentNotCreatedReason';
import { isWindows } from '../../../shared/platform/isWindows';
import { textFieldOf } from '../../../shared/utils/textFieldOf';
import { PLACE_LOST_REASON } from '../../../features/auto/placeLostReason';
import { isStartRowHeld } from './admission/isStartRowHeld';
import {
  closeNudgeOf,
  remoteJson,
  remoteOf,
  resumeOf,
  snapshotJson,
  snapshotOf,
} from './attemptBaseline';
import { carriedSnapshot } from './carriedSnapshot';
import { isChildStartLive } from './childRouting/isChildStartLive';
import { childImagesOf } from './childImagesOf';
import { delegationRoleOf } from './attemptEnvelope';
import { failAttempt } from './failAttempt';
import { failoverOf } from './failover/failoverOf';
import { isFailoverWaiting } from './failover/isFailoverWaiting';
import { launchFailover } from './failover/launchFailover';
import { launchImagesOf } from './launchSnapshot/launchImagesOf';
import { launchSnapshotFor } from './launchSnapshot/launchSnapshotFor';
import { readLaunchPermissions } from './level/readLaunchPermissions';
import { isPlaceMount } from './mount/isPlaceMount';
import { launchPlaceOf } from './mount/launchPlaceOf';
import type { ChildMountTarget, ChildStartOutcome, ChildTurnEnded } from './ports';
import { routedModelOf } from '../../slices/turn/childTurn/routedModelOf';
import { dropOrphanHelpers } from './slots/dropOrphanHelpers';
import { launchingIds } from './slots/launchingIds';
import { pausedWorkNoteOf } from './slots/pausedWorkNoteOf';
import { readNextToStart } from './slots/readNextToStart';
import { startQueuedAttempt } from './slots/startQueuedAttempt';
import { composeWithMessages } from './talk/composeWithMessages';
import { queuedMessagesOf } from './talk/queuedMessagesOf';
import { permissionGrantsOf } from './talk/permissionGrantsOf';
import { readSnapshot } from './readSnapshot';
import { recheckQueuedRouting } from './childRouting/recheckQueuedRouting';
import type { AgentVerbContext } from './verbContext';

export type LaunchChildrenParams = Readonly<{
  ctx: AgentVerbContext;
  treeId: AutoTree['id'];
  onChildEnded: (ended: ChildTurnEnded) => void;
}>;

export type LaunchChildrenOutcome = Readonly<{
  delegationIds: ReadonlyArray<string>;
  done: Promise<void>;
}>;

const LAUNCH_PHASES: ReadonlyArray<AutoTree['phase']> = ['delegating', 'waiting', 'merging'];

type LaunchTarget = ChildMountTarget & Readonly<{ branch: string | null }>;

type MountTargetParams = {
  readonly delegation: AutoDelegation;
};

const mountTargetOf = ({ delegation }: MountTargetParams): LaunchTarget | null => {
  const mountId = delegation.target['mountId'];
  const mountRevision = delegation.target['mountRevision'];
  const worktreePath = delegation.target['worktreePath'];
  if (
    typeof mountId !== 'string' ||
    typeof mountRevision !== 'number' ||
    typeof worktreePath !== 'string'
  ) {
    return null;
  }
  const branch = delegation.target['branch'];
  return {
    mountId,
    mountRevision,
    worktreePath,
    branch: typeof branch === 'string' && branch !== '' ? branch : null,
  };
};

type AttemptToLaunchParams = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly delegation: AutoDelegation;
  readonly role: AutoDelegationRole;
  readonly target: LaunchTarget;
};

const attemptToLaunch = async ({
  ctx,
  tree,
  delegation,
  role,
  target,
}: AttemptToLaunchParams): Promise<AutoAttempt | null> => {
  const isWriter = isAutoWriterRole({ role });
  const isOnBranch = !isPlaceMount({ mount: { id: target.mountId } });
  const attempts = await listAutoAttemptsOfDelegation({ db: ctx.db, delegationId: delegation.id });
  const latest = attempts[attempts.length - 1];
  if (delegation.state === 'accepted' && latest === undefined) {
    if (await isStartRowHeld({ ctx, delegation, role })) {
      return null;
    }
    const carried = isOnBranch
      ? await carriedSnapshot({ ctx, delegation, worktreePath: target.worktreePath })
      : null;
    const snapshot =
      carried === null && isOnBranch
        ? await readSnapshot({ ports: ctx.ports, worktreePath: target.worktreePath })
        : carried;
    const remote =
      isWriter && isOnBranch
        ? await ctx.ports.readRemoteHead({
            worktreePath: target.worktreePath,
            branch: target.branch,
          })
        : null;
    const launchSnapshot = await launchSnapshotFor({ ctx, tree, delegation });
    const started = await ctx.scheduler.startAttempt({
      treeId: tree.id,
      delegationId: delegation.id,
      generation: tree.generation,
      baseline: { ...snapshotJson({ snapshot, nowMs: ctx.now() }), ...remoteJson({ remote }) },
      writeSet: isWriter ? { worktreePath: target.worktreePath } : null,
      launchSnapshot,
      guardRows: isWriter ? await readLaunchPermissions({ db: ctx.db, treeId: tree.id }) : null,
    });
    return started.kind === 'started' ? started.attempt : null;
  }
  if (latest === undefined || latest.state !== 'starting' || latest.runId !== null) {
    return null;
  }
  if (delegation.state === 'accepted') {
    const claimed = await startQueuedAttempt({
      db: ctx.db,
      ownerId: ctx.scheduler.ownerId,
      nowMs: ctx.now(),
      delegation,
      attemptId: latest.id,
      generation: tree.generation,
    });
    if (claimed === null) {
      return null;
    }
  }
  const isSnapshotMissing = isOnBranch && snapshotOf({ baseline: latest.baseline }) === null;
  const isRemoteMissing =
    isWriter && isOnBranch && remoteOf({ baseline: latest.baseline }) === null;
  if (isSnapshotMissing || isRemoteMissing) {
    const snapshot = isSnapshotMissing
      ? await readSnapshot({ ports: ctx.ports, worktreePath: target.worktreePath })
      : null;
    const remote = isRemoteMissing
      ? await ctx.ports.readRemoteHead({ worktreePath: target.worktreePath, branch: target.branch })
      : null;
    const merge = mergeAutoAttemptBaselineStatement({
      attemptId: latest.id,
      patch: {
        ...(isSnapshotMissing ? snapshotJson({ snapshot, nowMs: ctx.now() }) : {}),
        ...remoteJson({ remote }),
      },
    });
    await ctx.db.execute(merge.sql, merge.params);
  }
  return getAutoAttempt({ db: ctx.db, attemptId: latest.id });
};

type TextParams = {
  readonly delegation: AutoDelegation;
  readonly attempt: AutoAttempt;
};

type SessionParams = {
  readonly delegation: AutoDelegation;
};

const isSessionKept = ({ delegation }: SessionParams): boolean => {
  const provider = delegation.routing['provider'];
  return typeof provider === 'string' && isAutoProviderResuming({ provider });
};

const kickoffTextOf = ({ delegation, attempt }: TextParams): string => {
  const resume = resumeOf({ baseline: attempt.baseline });
  const nudge = closeNudgeOf({ baseline: attempt.baseline });
  const failover = failoverOf({ baseline: attempt.baseline });
  const kickoff = delegation.request['kickoff'];
  const guard = storedLaunchGuardOf({ writeSet: attempt.writeSet });
  const guardBrief =
    guard === null ? null : launchGuardBriefOf({ guard, childAgentId: delegation.childAgentId });
  const setupFact = delegation.request['setupFact'];
  const stored = composeWithMessages({
    text: [kickoff, setupFact, delegation.request['folderNote']]
      .filter((part) => typeof part === 'string')
      .join('\n\n'),
    messages: queuedMessagesOf({ delegation }),
  });
  const brief = guardBrief === null ? stored : `${stored}\n\n${guardBrief}`;
  if (failover !== null) {
    const answered = resume ?? nudge?.answered ?? null;
    return composeFailoverKickoff({
      failure: failover.failure,
      brief,
      tail: failover.tail,
      answered:
        answered === null
          ? null
          : { question: answered.question, answer: answered.answer, report: answered.report },
    });
  }
  if (nudge !== null) {
    return composeCloseNudgeKickoff({
      role: delegationRoleOf({ delegation }),
      childAgentId: delegation.childAgentId,
      isWindows: isWindows(),
      memory: isSessionKept({ delegation })
        ? null
        : { brief, tail: nudge.tail, answered: nudge.answered },
    });
  }
  if (resume !== null) {
    return composeAnswerKickoff({
      childAgentId: delegation.childAgentId,
      question: resume.question,
      answer: resume.answer,
      memory: isSessionKept({ delegation }) ? null : { brief, tail: resume.tail },
      report: resume.report,
      isOnPage: resume.isOnPage,
    });
  }
  return brief;
};

type ImagesParams = TextParams & {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
};

const imagesOf = async ({
  ctx,
  tree,
  delegation,
  attempt,
}: ImagesParams): Promise<ReadonlyArray<MessageAttachment>> => {
  const isReminder = closeNudgeOf({ baseline: attempt.baseline }) !== null;
  if (isReminder && isSessionKept({ delegation })) {
    return [];
  }
  return (
    launchImagesOf({ snapshot: attempt.launchSnapshot }) ??
    (await childImagesOf({ ctx, tree, delegation }))
  );
};

type BriefVersionFieldParams = {
  readonly delegation: AutoDelegation;
};

const briefVersionField = ({
  delegation,
}: BriefVersionFieldParams): { readonly briefVersion?: number } => {
  const stored = delegation.request['briefVersion'];
  return typeof stored === 'number' ? { briefVersion: stored } : {};
};

type SetupFactParams = {
  readonly delegation: AutoDelegation;
  readonly setupFact: string | null;
};

const withSetupFact = ({ delegation, setupFact }: SetupFactParams): AutoDelegation => {
  const kickoff = delegation.request['kickoff'];
  return setupFact === null || (typeof kickoff === 'string' && kickoff.includes(setupFact))
    ? delegation
    : { ...delegation, request: { ...delegation.request, setupFact } };
};

type FolderNoteParams = {
  readonly delegation: AutoDelegation;
  readonly folderNote: string | null;
};

const withFolderNote = ({ delegation, folderNote }: FolderNoteParams): AutoDelegation =>
  folderNote === null
    ? delegation
    : { ...delegation, request: { ...delegation.request, folderNote } };

type LaunchOneParams = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly delegation: AutoDelegation;
  readonly onChildEnded: (ended: ChildTurnEnded) => void;
};

type StartParams = LaunchOneParams & {
  readonly attempt: AutoAttempt;
  readonly role: AutoDelegationRole;
  readonly target: LaunchTarget;
};

const startTurn = async ({
  ctx,
  tree,
  delegation,
  attempt,
  role,
  target,
  onChildEnded,
}: StartParams): Promise<ChildStartOutcome> => {
  const existing = await ctx.ports.lookupDeliveryRun({ deliveryId: attempt.id });
  if (existing !== null) {
    return { kind: 'duplicate', runId: existing.runId };
  }
  const current = await getAutoTree({ db: ctx.db, treeId: tree.id });
  if (
    current === null ||
    current.generation !== tree.generation ||
    current.stopState !== 'none' ||
    current.phase === 'stopping' ||
    current.phase === 'stopped'
  ) {
    return { kind: 'refused', reason: 'kickoff_failed', message: 'The work was stopped.' };
  }
  const grants = permissionGrantsOf({ delegation });
  const latest = await getAutoDelegation({ db: ctx.db, delegationId: delegation.id });
  const briefed = {
    ...delegation,
    request: { ...delegation.request, ...(latest !== null && messagesFieldOf({ latest })) },
  };
  try {
    return await ctx.ports.startChildTurn({
      treeId: tree.id,
      generation: tree.generation,
      delegationId: delegation.id,
      attemptId: attempt.id,
      childAgentId: delegation.childAgentId,
      sessionId: tree.sessionId,
      role,
      ...routedModelOf({ delegation }),
      ...(grants.length > 0 && { permissionOnceAllows: grants }),
      text: kickoffTextOf({ delegation: briefed, attempt }),
      images: await imagesOf({ ctx, tree, delegation, attempt }),
      mountTarget: {
        mountId: target.mountId,
        mountRevision: target.mountRevision,
        worktreePath: target.worktreePath,
      },
      runId: ctx.ports.newId(),
      captureMode: delegation.reviseOf === null ? 'new' : 'revise',
      ...briefVersionField({ delegation }),
      isStillLive: () =>
        isChildStartLive({
          db: ctx.db,
          treeId: tree.id,
          generation: tree.generation,
          attemptId: attempt.id,
        }),
      onEnded: onChildEnded,
    });
  } catch (error) {
    return { kind: 'refused', reason: 'kickoff_failed', message: formatError(error) };
  }
};

type MessagesFieldParams = {
  readonly latest: AutoDelegation;
};

const messagesFieldOf = ({ latest }: MessagesFieldParams) => {
  const messages = latest.request['messages'];
  return messages === undefined ? {} : { messages };
};

type ReasonParams = {
  readonly code: string;
  readonly message: string;
};

const reasonOf = ({ code, message }: ReasonParams): string =>
  message.trim() === '' ? code : `${code}: ${message.trim()}`;

type FirstStartParams = {
  readonly ctx: AgentVerbContext;
  readonly delegation: AutoDelegation;
};

const isFirstQueuedStart = async ({ ctx, delegation }: FirstStartParams): Promise<boolean> => {
  if (
    delegation.state !== 'accepted' ||
    delegation.reviseOf !== null ||
    delegation.request['continueWith'] !== undefined
  ) {
    return false;
  }
  const attempts = await listAutoAttemptsOfDelegation({ db: ctx.db, delegationId: delegation.id });
  return attempts.length === 0;
};

const launchOne = async ({
  ctx,
  tree,
  delegation: queued,
  onChildEnded,
}: LaunchOneParams): Promise<void> => {
  const role = delegationRoleOf({ delegation: queued });
  const stored = mountTargetOf({ delegation: queued });
  if (stored === null) {
    return;
  }
  const place = isPlaceMount({ mount: { id: stored.mountId } })
    ? await launchPlaceOf({
        ports: ctx.ports,
        sessionId: tree.sessionId,
        role,
        placeId: stored.mountId,
        name: textFieldOf({ source: queued.target, key: 'mountName' }) ?? 'This project',
      })
    : null;
  const target = place?.kind === 'ready' ? { ...stored, worktreePath: place.path } : stored;
  const setupFact = await ctx.ports.waitForMount({ mountId: target.mountId });
  const rechecked = (await isFirstQueuedStart({ ctx, delegation: queued }))
    ? await recheckQueuedRouting({ ctx, tree, delegation: queued, role })
    : { kind: 'ready' as const, delegation: queued };
  const routed = rechecked.kind === 'ready' ? rechecked.delegation : queued;
  const folderNote = pausedWorkNoteOf({
    delegation: routed,
    open: await listOpenAutoDelegations({ db: ctx.db, treeId: tree.id }),
  });
  const delegation = withFolderNote({
    delegation: withSetupFact({ delegation: routed, setupFact }),
    folderNote,
  });
  const attempt = await attemptToLaunch({ ctx, tree, delegation, role, target });
  if (attempt === null) {
    return;
  }
  if (place?.kind === 'lost') {
    await failAttempt({
      ctx,
      delegation,
      attempt,
      generation: tree.generation,
      reason: reasonOf({ code: PLACE_LOST_REASON, message: place.message }),
      outcome: 'blocked',
    });
    return;
  }
  if (rechecked.kind === 'blocked') {
    await failAttempt({
      ctx,
      delegation,
      attempt,
      generation: tree.generation,
      reason: reasonOf({ code: rechecked.code, message: rechecked.message }),
      outcome: 'blocked',
    });
    return;
  }
  const failover = failoverOf({ baseline: attempt.baseline });
  const launch =
    failover === null
      ? ({ kind: 'go', delegation } as const)
      : await launchFailover({ ctx, tree, delegation, attempt, failover, role });
  if (launch.kind === 'wait') {
    return;
  }
  if (launch.kind === 'refused') {
    await failAttempt({
      ctx,
      delegation,
      attempt,
      generation: tree.generation,
      reason: MODEL_REFUSAL,
    });
    return;
  }
  await runAttempt({
    ctx,
    tree,
    delegation: launch.delegation,
    onChildEnded,
    attempt,
    role,
    target,
  });
};

type RunAttemptParams = LaunchOneParams & {
  readonly attempt: AutoAttempt;
  readonly role: AutoDelegationRole;
  readonly target: LaunchTarget;
};

const runAttempt = async ({
  ctx,
  tree,
  delegation,
  onChildEnded,
  attempt,
  role,
  target,
}: RunAttemptParams): Promise<void> => {
  const isReminder = closeNudgeOf({ baseline: attempt.baseline }) !== null;
  const fail = (reason: string) =>
    failAttempt({
      ctx,
      delegation,
      attempt,
      generation: tree.generation,
      reason: isReminder ? NO_CLOSING_REASON : reason,
    });
  try {
    await ctx.ports.ensureChildAgent({
      delegation,
      sessionId: tree.sessionId,
      parentAgentId: tree.rootAgentId,
    });
  } catch (error) {
    await fail(reasonOf({ code: AGENT_NOT_CREATED_REASON, message: formatError(error) }));
    return;
  }
  const outcome = await startTurn({ ctx, tree, delegation, onChildEnded, attempt, role, target });
  if (outcome.kind === 'refused') {
    await fail(reasonOf({ code: outcome.reason, message: outcome.message }));
    return;
  }
  const marked = await ctx.scheduler.markAttemptRunning({
    attemptId: attempt.id,
    delegationId: delegation.id,
    generation: tree.generation,
    runId: outcome.runId,
  });
  if (marked === 'lost') {
    await ctx.ports.cancelRun({ sessionId: tree.sessionId, agentId: delegation.childAgentId });
  }
};

export const launchChildren = async ({
  ctx,
  treeId,
  onChildEnded,
}: LaunchChildrenParams): Promise<LaunchChildrenOutcome> => {
  const none: LaunchChildrenOutcome = { delegationIds: [], done: Promise.resolve() };
  const isOwner = await ctx.scheduler.claim({ treeId });
  const tree = isOwner ? await getAutoTree({ db: ctx.db, treeId }) : null;
  if (
    tree === null ||
    tree.stopState !== 'none' ||
    tree.activeRunId !== null ||
    !LAUNCH_PHASES.includes(tree.phase)
  ) {
    return none;
  }
  const open = await dropOrphanHelpers({
    db: ctx.db,
    open: await listOpenAutoDelegations({ db: ctx.db, treeId }),
    nowMs: ctx.now(),
  });
  const next = await readNextToStart({ db: ctx.db, treeId, open });
  const starting: AutoDelegation[] = [];
  for (const delegation of next.starting) {
    if (
      !(await isFailoverWaiting({
        ctx,
        tree,
        delegation,
        role: delegationRoleOf({ delegation }),
      }))
    ) {
      starting.push(delegation);
    }
  }
  const launchable = [...starting, ...next.queued];
  for (const delegation of launchable) {
    launchingIds.add(delegation.id);
  }
  const launchGuarded = async (delegation: AutoDelegation): Promise<void> => {
    try {
      await launchOne({ ctx, tree, delegation, onChildEnded });
    } finally {
      launchingIds.delete(delegation.id);
    }
  };
  return {
    delegationIds: launchable.map((delegation) => delegation.id),
    done: Promise.all(launchable.map(launchGuarded)).then(() => undefined),
  };
};
