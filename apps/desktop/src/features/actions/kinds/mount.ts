import { readOnlyOnline } from '../../../store/runtime/worktreeStatuses/onlyOnline';
import {
  Copy,
  GitBranch,
  GitPullRequestCreate,
  History,
  ListPlus,
  RotateCcw,
  Undo2,
} from '@goodboy/ui/icons';
import type { MountId, MountPullRequestProvider, SessionId, WorktreeStatus } from '@goodboy/types';
import { branchLinkOf } from '../../../store/slices/project-mounts/workRecord/branchLinkOf';
import { recoveryAttachOptionsOf } from '../../../store/slices/project-mounts/workRecord/recoveryAttachOptionsOf';
import { fetchableRequestOf } from '../../../store/slices/project-mounts/workRecord/fetchableRequestOf';
import type { AppStore } from '../../../store/store';
import type { RemoteHostKind } from '../../../shared/utils/remoteHost';
import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import { folderWaitLineOf } from '../../../store/slices/folder-writes/folderWaitLineOf';
import { folderWriterAtOf } from '../../branch/folderWriterAtOf';
import { folderBlockedReasonOf } from './folderBlockedReasonOf';
import { openFolderAction } from '../openFolderAction';
import { openInConfiguredTerminal } from '../../../shared/lib/terminalApp';
import { NAMES } from '../../../shared/utils/names';
import { openExplorePane } from '../../explore/openExplorePane';
import { requestRunMenu } from '../../terminal/runMenuRequest';
import { MOUNT_OVERLAP_CARD_ACTION } from './mountOverlapCardAction';
import { liveMounts } from '../../overlap/liveMounts';
import { overlapGroupOf } from '../../overlap/overlapGroupOf';
import { MOUNT_CLEAN_UP_ACTION } from './mountCleanUpAction';
import { MOUNT_CLOSE_ACTION } from './mountCloseAction';
import { MOUNT_CLOSE_KEEP_FOLDER_ACTION } from './mountCloseKeepFolderAction';
import { mountCleanupBlockers } from '../../../store/slices/mount-cleanup/cleanupPolicy';
import {
  mountRequestOf,
  sessionMountViews,
} from '../../../store/slices/project-mounts/mountRowModel';
import { isScribeWriting } from '../../../store/slices/scribe/isScribeWriting';
import { SCRIBE_WRITING_REASON } from '../../../store/slices/scribe/scribeWritingReason';
import { mountReviewGithub } from '../../review/mountReviewGithub';
import { eligibleReviewThreadCount } from '../../suggestions/eligibleThreads';
import { BLOCKER_SENTENCE } from '../../session/components/SessionOverviewPane/ProjectMountRows/BLOCKER_SENTENCE';
import { dispatchAfterNavigation } from '../dispatchAfterNavigation';
import type { ActionDefinition, ObjectKindDefinition, MountActionTarget } from '../types';
import { isLeadPushingOf } from '../../../store/slices/auto-view/isLeadPushingOf';
import { abortRebase, rebaseMount, settleRequest } from './gitRuns';
import { mountFacts, type MountFacts } from './mountFacts';
import { ALL_READ } from '../../../shared/lib/allRead';
import { mountFactsReadOf } from './mountFactsReadOf';
import { pushAction } from './pushAction';
import { offerMountRowUndo } from './offerMountRowUndo';
import { mountRebaseConflictOf } from './mountRebaseConflictOf';
import { isRebaseRunningOf } from '../../../store/slices/history/isRebaseRunningOf';
import { selectRebaseStop } from '../../../store/slices/history/selectRebaseStop';
import { autoUnavailableReason } from '../../auto/autoUnavailableReason';
import { sessionLeadOf } from '../../work/sendToLead/sessionLeadOf';
import { selectProjectById } from '../../../store/slices/projects/selectProjectById';
import { captureStartHint } from '../../../store/slices/startHints/captureStartHint';
import { START_HINT_SCOPES } from '../../../store/slices/startHints/startHintScopes';
import { VERBS } from '../../../shared/utils/verbs';

type FactsOnly = { readonly facts: MountFacts };

export const MOUNT_PUT_TASK_EVENT = 'goodboy:mount-put-task';

export const mountEventName = ({
  name,
  mountId,
}: {
  readonly name: string;
  readonly mountId: MountId;
}): string => `${name}:${mountId}`;

const REMOVE_FROM_SESSION = NAMES.removeFromSession;

const isOpen = ({ facts }: FactsOnly): boolean => !facts.isClosed && facts.worktreePath !== null;

const openRequestOf = ({
  facts,
}: FactsOnly): {
  readonly provider: MountPullRequestProvider;
  readonly prNumber: number;
} | null => {
  const isLive = facts.pr === 'open' || facts.pr === 'draft';
  if (!isLive || facts.requestProvider === null || facts.requestNumber === null) {
    return null;
  }
  return { provider: facts.requestProvider, prNumber: facts.requestNumber };
};

const isAsking = ({ facts }: FactsOnly): boolean =>
  facts.rebaseConflict !== null && !facts.rebaseConflict.isWithAuto;

const statusParams = ({ facts }: FactsOnly) => ({
  worktreePath: facts.worktreePath ?? '',
  baseBranch: facts.mountBaseBranch,
});

const REFERENCE_EDITORS = new Set(['code', 'cursor']);

const MOUNT_ACTIONS: ReadonlyArray<ActionDefinition<MountFacts>> = [
  MOUNT_OVERLAP_CARD_ACTION,
  {
    id: 'mount.openPullRequest',
    label: ({ facts }) => `Open ${facts.requestLabel ?? 'the pull request'}`,
    shortLabel: ({ facts }) => facts.requestLabel ?? 'Pull request',
    icon: CONCEPT_ICONS.pr,
    group: 'next',
    shortcut: 'lens.pr',
    when: ({ facts }) => facts.pr !== null && !facts.isClosed,
    slot: () => 'inline',
    run: async ({ facts, env }) => {
      if (facts.requestProvider === null) {
        return;
      }
      settleRequest({
        outcome: await env.getState().openMountRequest({
          sessionId: facts.sessionId,
          mountId: facts.mountId,
          provider: facts.requestProvider,
          ...(facts.requestNumber !== null && { requestNumber: facts.requestNumber }),
        }),
      });
    },
  },
  {
    id: 'mount.openDiff',
    readNeeds: ['git', 'hostSettled'],
    readingSlot: 'inline',
    ...VERBS.openInChanges,
    group: 'open',
    placement: 'palette',
    shortcut: 'lens.files',
    when: ({ facts }) => isOpen({ facts }) && (facts.ahead > 0 || facts.dirty > 0),
    slot: () => 'inline',
    run: ({ facts, env }) => {
      if (facts.worktreePath !== null) {
        env.getState().openMountDiff(facts.sessionId, facts.worktreePath);
      }
    },
  },
  {
    id: 'mount.openReview',
    label: `Open ${NAMES.comments}`,
    shortLabel: ({ facts }) => `${facts.comments} to resolve`,
    icon: CONCEPT_ICONS.review,
    group: 'open',
    placement: 'palette',
    shortcut: 'lens.review',
    when: ({ facts }) => facts.comments > 0 && !facts.isClosed,
    slot: () => 'inline',
    run: async ({ facts, env }) => {
      settleRequest({
        outcome: await env.getState().openReviewTarget({
          sessionId: facts.sessionId,
          ...(facts.requestNumber !== null && {
            destination: {
              kind: 'comments',
              mountId: facts.mountId,
              prNumber: facts.requestNumber,
            },
          }),
        }),
      });
    },
  },
  {
    id: 'mount.openInEditor',
    label: 'Open in editor',
    icon: CONCEPT_ICONS.editor,
    group: 'open',
    when: isOpen,
    choices: ({ facts }) =>
      facts.editors.map((editor) => ({ id: editor.binary, label: editor.label, isCurrent: false })),
    run: ({ facts, choice }) =>
      openFolderAction({ path: facts.worktreePath, sessionId: facts.sessionId, editor: choice }),
  },
  {
    id: 'mount.openTerminal',
    ...VERBS.openInTerminal,
    group: 'open',
    when: isOpen,
    slot: ({ facts }) => (facts.isRebasing || isAsking({ facts }) ? 'notice' : 'menu'),
    run: ({ facts, env }) => {
      if (facts.worktreePath !== null) {
        env.getState().openMountTerminal(facts.sessionId, facts.worktreePath);
      }
    },
  },
  {
    id: 'mount.openInTerminalApp',
    ...VERBS.openInExternalTerminal,
    group: 'open',
    placement: 'palette',
    when: isOpen,
    run: async ({ facts, env }) => {
      if (facts.worktreePath === null) {
        return;
      }
      await openInConfiguredTerminal({ path: facts.worktreePath, state: env.getState() });
    },
  },
  {
    id: 'mount.scripts',
    label: 'Run a script',
    icon: CONCEPT_ICONS.scripts,
    group: 'open',
    placement: 'palette',
    when: isOpen,
    run: ({ facts }) => {
      if (facts.worktreePath !== null) {
        requestRunMenu({
          target: { sessionId: facts.sessionId, worktreePath: facts.worktreePath },
        });
      }
    },
  },
  {
    id: 'mount.rebase',
    readNeeds: ['git', 'hostSettled'],
    readingSlot: 'inline',
    label: ({ facts }) => `Rebase on ${facts.baseBranch}`,
    icon: GitBranch,
    group: 'act',
    placement: 'palette',
    when: ({ facts }) =>
      isOpen({ facts }) &&
      facts.behind > 0 &&
      !facts.isRebasing &&
      !isAsking({ facts }) &&
      facts.isLeadPushing !== true,
    blockedReason: folderBlockedReasonOf,
    isBusy: ({ facts }) => facts.isRebaseRunning === true,
    slot: ({ facts }) => (facts.pr === 'merged' ? 'menu' : 'inline'),
    pendingLabel: ({ facts }) => `Rebasing on ${facts.baseBranch}…`,
    run: ({ facts, env }) =>
      rebaseMount({
        env,
        sessionId: facts.sessionId,
        mountId: facts.mountId,
        ...statusParams({ facts }),
      }),
  },
  {
    ...pushAction({
      id: 'mount.push',
      slot: ({ facts }) =>
        facts.pr !== null && facts.behind === 0 && !facts.isDiverged ? 'inline' : 'menu',
    }),
    placement: 'palette',
  },
  {
    id: 'mount.createPullRequest',
    readNeeds: ['git', 'host'],
    readingSlot: 'inline',
    label: ({ facts }) => (facts.createProvider === 'gitlab' ? 'Create MR' : 'Create PR'),
    icon: GitPullRequestCreate,
    group: 'act',
    placement: 'palette',
    when: ({ facts }) =>
      isOpen({ facts }) &&
      facts.pr === null &&
      facts.ahead > 0 &&
      !facts.isRebasing &&
      facts.createProvider !== null,
    blockedReason: ({ facts }) =>
      facts.createProvider === 'github' && facts.isScribeWriting ? SCRIBE_WRITING_REASON : null,
    slot: ({ facts }) => (facts.behind === 0 ? 'inline' : 'menu'),
    run: async ({ facts, env }) => {
      if (facts.createProvider === null) {
        return;
      }
      settleRequest({
        outcome: await env.getState().openMountRequest({
          sessionId: facts.sessionId,
          mountId: facts.mountId,
          provider: facts.createProvider,
        }),
      });
    },
  },
  {
    id: 'mount.abortRebase',
    label: 'Abort rebase',
    icon: Undo2,
    group: 'act',
    when: ({ facts }) => isOpen({ facts }) && facts.isRebasing,
    slot: () => 'notice',
    pendingLabel: () => 'Aborting…',
    confirm: () => ({
      title: 'Abort the rebase?',
      description: 'The branch returns to its state before the rebase. Conflict fixes are lost.',
      confirmLabel: 'Abort rebase',
      role: 'danger',
    }),
    run: ({ facts }) => abortRebase(statusParams({ facts })),
  },
  {
    id: 'mount.resolveRebaseWithAuto',
    label: ({ facts }) =>
      `${facts.hasLead === true ? NAMES.sendToLead : NAMES.startNewLead} for the rebase conflicts`,
    shortLabel: ({ facts }) => (facts.hasLead === true ? NAMES.sendToLead : NAMES.startNewLead),
    icon: CONCEPT_ICONS.auto,
    group: 'act',
    placement: 'palette',
    when: ({ facts }) => isOpen({ facts }) && isAsking({ facts }),
    blockedReason: ({ facts }) => facts.autoBlockedReason,
    slot: () => 'notice',
    pendingLabel: ({ facts }) => (facts.hasLead === true ? 'Sending…' : 'Starting the Lead…'),
    run: async ({ facts, env }) => {
      const state = env.getState();
      const capture = captureStartHint({
        state,
        sessionId: facts.sessionId,
        scope: START_HINT_SCOPES.rebase({ mountId: facts.mountId }),
      });
      const outcome = await state.resolveRebaseWithAuto({
        sessionId: facts.sessionId,
        mountIds: [facts.mountId],
        hint: capture.text,
        onAccepted: () => env.getState().settleStartHint({ capture }),
      });
      return outcome.kind === 'nothing' ? 'unchanged' : 'done';
    },
  },
  {
    id: 'mount.abortRebaseConflict',
    label: 'Abort rebase',
    icon: Undo2,
    group: 'act',
    placement: 'palette',
    when: ({ facts }) => isAsking({ facts }),
    slot: () => 'notice',
    pendingLabel: () => 'Aborting…',
    run: ({ facts, env }) =>
      env.getState().keepRebaseStop({ sessionId: facts.sessionId, mountId: facts.mountId }),
  },
  {
    id: 'mount.rewriteHistory',
    readNeeds: ['git', 'hostSettled'],
    label: NAMES.editCommits,
    icon: History,
    group: 'act',
    placement: 'palette',
    when: ({ facts }) => isOpen({ facts }) && facts.ahead > 0 && facts.pr !== 'merged',
    blockedReason: ({ facts }) => {
      if (facts.isRebasing) {
        return 'Finish or abort the rebase first.';
      }
      return folderBlockedReasonOf({ facts });
    },
    run: ({ facts, env }) => env.getState().openRewriteHistory(facts.sessionId, facts.worktreePath),
  },
  {
    id: 'mount.putTaskOnBranch',
    slot: () => 'chip',
    label: 'Link a task to this branch',
    icon: ListPlus,
    group: 'act',
    placement: 'palette',
    when: ({ facts }) => facts.branch !== '' && !facts.isClosed,
    run: ({ facts }) => {
      dispatchAfterNavigation({
        name: mountEventName({ name: MOUNT_PUT_TASK_EVENT, mountId: facts.mountId }),
      });
    },
  },
  {
    id: 'mount.reopen',
    label: 'Reopen',
    icon: RotateCcw,
    group: 'next',
    when: ({ facts }) =>
      facts.isClosed &&
      (!facts.isBranchGone ||
        (!facts.canRestoreBranch && (facts.fetchableRequest ?? null) !== null)),
    slot: () => 'inline',
    pendingLabel: () => 'Reopening…',
    run: async ({ facts, env }) => {
      const request = openRequestOf({ facts }) ?? facts.fetchableRequest ?? null;
      await env.getState().attachMount({
        sessionId: facts.sessionId,
        mountId: facts.mountId,
        ...(request === null ? {} : recoveryAttachOptionsOf(request)),
      });
    },
  },
  {
    id: 'mount.restoreBranch',
    label: 'Reopen branch',
    icon: RotateCcw,
    group: 'next',
    when: ({ facts }) => facts.canRestoreBranch,
    slot: () => 'inline',
    pendingLabel: () => 'Reopening…',
    run: async ({ facts, env }) => {
      await env
        .getState()
        .restoreGoneBranch({ sessionId: facts.sessionId, mountId: facts.mountId });
    },
  },
  {
    id: 'mount.copyBranch',
    label: 'Copy branch name',
    icon: Copy,
    group: 'copy',
    when: ({ facts }) => facts.branch !== '',
    run: ({ facts, env }) => env.copyText({ text: facts.branch }),
  },
  {
    id: 'mount.copyPath',
    ...VERBS.copyPath,
    group: 'copy',
    when: ({ facts }) => (facts.worktreePath ?? facts.keptPath) !== null,
    run: ({ facts, env }) => env.copyText({ text: facts.worktreePath ?? facts.keptPath ?? '' }),
  },
  MOUNT_CLEAN_UP_ACTION,
  MOUNT_CLOSE_ACTION,
  MOUNT_CLOSE_KEEP_FOLDER_ACTION,
  {
    id: 'mount.forget',
    label: REMOVE_FROM_SESSION,
    icon: CONCEPT_ICONS.delete,
    group: 'danger',
    when: ({ facts }) => facts.isClosed && !facts.isBranchGone,
    blockedReason: ({ facts }) => facts.blockers[0] ?? null,
    isUndoable: true,
    run: async ({ facts, env }) => {
      const { removed } = await env
        .getState()
        .forgetMount({ sessionId: facts.sessionId, mountId: facts.mountId });
      offerMountRowUndo({ env, removed, label: facts.label, isFolderRemoved: false });
    },
  },
  {
    id: 'mount.removeGone',
    pendingLabel: () => 'Removing…',
    label: REMOVE_FROM_SESSION,
    icon: CONCEPT_ICONS.delete,
    group: 'danger',
    when: ({ facts }) => facts.isBranchGone,
    blockedReason: ({ facts }) => facts.blockers[0] ?? null,
    isUndoable: true,
    confirm: ({ facts }) =>
      facts.keptPath === null
        ? null
        : {
            title: `Remove ${facts.label} from the session?`,
            description: "The kept folder goes too, and Undo can't bring it back.",
            confirmLabel: REMOVE_FROM_SESSION,
            role: 'danger',
          },
    run: async ({ facts, env }) => {
      const result = await env
        .getState()
        .removeGoneMount({ sessionId: facts.sessionId, mountId: facts.mountId });
      if (result.kind !== 'forgotten') {
        throw new Error(result.reason ?? `The folder for ${facts.label} stayed.`);
      }
      offerMountRowUndo({
        env,
        removed: result.removed,
        label: facts.label,
        isFolderRemoved: result.isFolderRemoved,
      });
    },
  },
  {
    id: 'mount.browseFiles',
    label: 'Browse files',
    icon: CONCEPT_ICONS.explore,
    group: 'open',
    placement: 'palette',
    shortcut: 'lens.explore',
    when: isOpen,
    run: ({ facts, env }) => {
      if (facts.worktreePath === null) {
        return;
      }
      openExplorePane({
        state: env.getState(),
        sessionId: facts.sessionId,
        mountPath: facts.worktreePath,
      });
    },
  },
];

export const mountFactsFor = ({
  state,
  sessionId,
  mountId,
  status,
  remoteKind,
}: {
  readonly state: AppStore;
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly status: WorktreeStatus | null;
  readonly remoteKind: RemoteHostKind | null;
}): MountFacts | null => {
  const view =
    sessionMountViews({ state, sessionId }).find((candidate) => candidate.id === mountId) ?? null;
  if (view === null) {
    return null;
  }
  const project = selectProjectById(state, view.projectId);
  const request = mountRequestOf({ state, mountId });
  const github = mountReviewGithub({ state, sessionId, mountId });
  const isAttached = view.isAttached && view.worktreePath !== null;
  const path = view.worktreePath ?? view.lastWorktreePath ?? '';
  const writer = folderWriterAtOf({ state, sessionId, mountId, worktreePath: path });
  const label = view.branch === '' ? (project?.name ?? view.mountName) : view.branch;
  return mountFacts({
    sessionId,
    mountId,
    projectId: view.projectId,
    label,
    branch: view.branch,
    baseBranch: view.baseBranch ?? project?.baseBranch ?? 'main',
    mountBaseBranch: view.baseBranch,
    worktreePath: view.worktreePath,
    keptPath:
      view.diskState === 'missing' || view.diskState === 'removed' ? null : view.lastWorktreePath,
    isRepo: (project?.kind ?? 'repo') === 'repo',
    reads: mountFactsReadOf({
      state,
      sessionId,
      mountId,
      view,
      isRepo: (project?.kind ?? 'repo') === 'repo',
      status,
      remoteKind,
    }),
    isAttached,
    isBranchGone: state.mountBranchGone[mountId] !== undefined,
    canRestoreBranch: (state.mountBranchGone[mountId]?.restorableBranchId ?? null) !== null,
    request,
    fetchableRequest: fetchableRequestOf({
      link: branchLinkOf({ links: state.mountPrLinks, view }),
    }),
    status,
    remoteKind,
    comments:
      request === null || request.provider !== 'github' || github?.pr?.number !== request.number
        ? 0
        : eligibleReviewThreadCount({
            github,
            rows: state.sessionResolveThreads[sessionId] ?? [],
          }),
    isScribeWriting: isScribeWriting({ scribeWork: state.scribeWork, mountId }),
    editors: state.detectedEditors.filter((editor) => REFERENCE_EDITORS.has(editor.binary)),
    onlyOnline: readOnlyOnline({ mountId, branch: view.branch }),
    rebaseConflict: mountRebaseConflictOf({
      run: selectRebaseStop({ state, sessionId, mountId })?.run,
    }),
    autoBlockedReason: autoUnavailableReason({ state }),
    hasLead: sessionLeadOf({ state, sessionId }) !== null,
    isLeadPushing: isLeadPushingOf({
      views: state.autoTreeViews[sessionId] ?? [],
      mountId,
    }),
    folderWait: writer === null ? null : folderWaitLineOf({ writer }),
    isRebaseRunning: isRebaseRunningOf({ run: state.historyRuns[mountId] ?? null }),
    overlapCount:
      overlapGroupOf({ mounts: liveMounts.snapshot().mounts, mountId })?.sharedPaths.length ?? 0,
    blockers: mountCleanupBlockers({
      state,
      sessionId,
      mountId,
      worktreePath: path,
    }).map((blocker) => BLOCKER_SENTENCE[blocker]({ projectName: project?.name ?? label })),
  });
};

export const MOUNT_KIND: ObjectKindDefinition<MountActionTarget, MountFacts> = {
  noun: 'worktree',
  facts: ({ state, target }) =>
    mountFactsFor({
      state,
      sessionId: target.sessionId,
      mountId: target.mountId,
      status: target.status,
      remoteKind: target.remoteKind,
    }),
  readOf: ({ facts }) => facts.reads ?? ALL_READ,
  actions: MOUNT_ACTIONS,
};
