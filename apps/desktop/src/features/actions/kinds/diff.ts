import {
  ArchiveRestore,
  Copy,
  FileCode,
  GitBranch,
  GitCompare,
  GitPullRequestCreate,
  History,
  Undo2,
} from '@goodboy/ui/icons';
import type { SessionId } from '@goodboy/types';
import { CONCEPT_ICONS } from '../../../shared/components/conceptIcons';
import { dirtyTreeSentence } from '../../../shared/lib/dirtyTreeCopy';
import { openFolderAction } from '../openFolderAction';
import { SCRIBE_WRITING_REASON } from '../../../store/slices/scribe/scribeWritingReason';
import { selectMountForPath } from '../../../store/slices/project-mounts/selectors';
import { dispatchAfterNavigation } from '../dispatchAfterNavigation';
import type { ActionDefinition, DiffActionTarget, ObjectKindDefinition } from '../types';
import { countNoun } from '../../../shared/utils/countNoun';
import { NAMES } from '../../../shared/utils/names';
import { runningAgentCountOf } from '../../../store/runtime/live-work/runningAgentCountOf';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import { archiveConfirmOf } from '../../session/archiveConfirmOf';
import { archiveSessions } from '../../session/sessionArchive';
import { lifecyclePortsOf } from './lifecyclePortsOf';
import { abortRebase, rebaseMount, settleRequest } from './gitRuns';
import { REBASE_RUNNING_REASON } from './rebaseRunningReason';
import { mountFactsFor } from './mount';
import type { MountFacts } from './mountFacts';
import { MOUNT_CLEAN_UP_ACTION } from './mountCleanUpAction';
import { mountCleanUpWordsOf } from './mountCleanUpWordsOf';
import { pushAction } from './pushAction';
import { copySetupFilesAndTell } from './copySetupFilesAndTell';
import { VERBS } from '../../../shared/utils/verbs';

export type DiffFacts = MountFacts & {
  readonly patch: string;
  readonly rebaseConflicts: number;
  readonly runningAgentCount?: number;
};

type FactsOnly = { readonly facts: DiffFacts };

export const DIFF_CHANGE_BASE_EVENT = 'goodboy:diff-change-base';
export const DIFF_REBASE_ONTO_EVENT = 'goodboy:diff-rebase-onto';
export const HISTORY_SHOW_BACKUPS_EVENT = 'goodboy:history-show-backups';
export const HISTORY_FOCUS_BASE_EVENT = 'goodboy:history-focus-base';

export const diffEventName = ({
  name,
  sessionId,
}: {
  readonly name: string;
  readonly sessionId: SessionId;
}): string => `${name}:${sessionId}`;

const hasPr = ({ facts }: FactsOnly): boolean => facts.pr !== null;

const dirtyReason = ({ facts }: FactsOnly): string | null =>
  facts.dirty > 0 ? dirtyTreeSentence({ count: facts.dirty }) : null;

const statusParams = ({ facts }: FactsOnly) => ({
  worktreePath: facts.worktreePath ?? '',
  baseBranch: facts.mountBaseBranch,
});

const DIFF_ACTIONS: ReadonlyArray<ActionDefinition<DiffFacts>> = [
  {
    id: 'diff.continueRebase',
    ...VERBS.openInTerminal,
    group: 'open',
    when: ({ facts }) => facts.isRebasing,
    slot: () => 'primary',
    run: ({ facts, env }) => {
      if (facts.worktreePath !== null) {
        env.getState().openMountTerminal(facts.sessionId, facts.worktreePath);
      }
    },
  },
  {
    id: 'diff.openTerminal',
    ...VERBS.openInTerminal,
    group: 'open',
    when: ({ facts }) => !facts.isRebasing,
    run: ({ facts, env }) => {
      if (facts.worktreePath !== null) {
        env.getState().openMountTerminal(facts.sessionId, facts.worktreePath);
      }
    },
  },
  {
    id: 'diff.openInEditor',
    label: 'Open in editor',
    icon: FileCode,
    group: 'open',
    when: () => true,
    run: ({ facts }) => openFolderAction({ path: facts.worktreePath, sessionId: facts.sessionId }),
  },
  {
    id: 'diff.rebase',
    label: ({ facts }) =>
      facts.rebaseConflicts > 0
        ? `Rebase on ${facts.baseBranch} · ${countNoun({ count: facts.rebaseConflicts, one: 'conflict', many: 'conflicts' })}`
        : `Rebase on ${facts.baseBranch}`,
    icon: GitBranch,
    group: 'act',
    when: ({ facts }) => facts.behind > 0 && !facts.isRebasing && facts.isLeadPushing !== true,
    blockedReason: dirtyReason,
    isBusy: ({ facts }) => facts.isRebaseRunning === true,
    slot: () => 'primary',
    pendingLabel: ({ facts }) => `Rebasing on ${facts.baseBranch}…`,
    doneLabel: ({ facts }) => `Rebased on ${facts.baseBranch}.`,
    run: ({ facts, env }) =>
      rebaseMount({
        env,
        sessionId: facts.sessionId,
        mountId: facts.mountId,
        ...statusParams({ facts }),
      }),
  },
  {
    id: 'diff.rebaseOnto',
    label: 'Rebase…',
    icon: GitBranch,
    group: 'act',
    when: ({ facts }) =>
      !facts.isRebasing &&
      facts.isRepo &&
      facts.pr !== 'merged' &&
      facts.worktreePath !== null &&
      facts.isLeadPushing !== true,
    blockedReason: ({ facts }) =>
      facts.isRebaseRunning === true ? REBASE_RUNNING_REASON : dirtyReason({ facts }),
    run: ({ facts }) => {
      dispatchAfterNavigation({
        name: diffEventName({ name: DIFF_REBASE_ONTO_EVENT, sessionId: facts.sessionId }),
      });
    },
  },
  pushAction({
    id: 'diff.push',
    slot: ({ facts }) =>
      hasPr({ facts }) && facts.behind === 0 && !facts.isDiverged ? 'primary' : 'menu',
  }),
  {
    id: 'diff.createPullRequest',
    label: ({ facts }) => (facts.createProvider === 'gitlab' ? 'Create MR' : 'Create PR'),
    icon: GitPullRequestCreate,
    group: 'act',
    when: ({ facts }) =>
      !hasPr({ facts }) && facts.ahead > 0 && !facts.isRebasing && facts.createProvider !== null,
    blockedReason: ({ facts }) =>
      facts.createProvider === 'github' && facts.isScribeWriting ? SCRIBE_WRITING_REASON : null,
    slot: ({ facts }) => (facts.behind === 0 ? 'primary' : 'menu'),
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
    id: 'diff.abortRebase',
    label: 'Abort rebase',
    icon: Undo2,
    group: 'act',
    when: ({ facts }) => facts.isRebasing,
    slot: () => 'secondary',
    pendingLabel: () => 'Aborting…',
    doneLabel: () => 'Rebase aborted.',
    confirm: () => ({
      title: 'Abort the rebase?',
      description: 'The branch returns to its state before the rebase. Conflict fixes are lost.',
      confirmLabel: 'Abort rebase',
      role: 'danger',
    }),
    run: ({ facts }) => abortRebase(statusParams({ facts })),
  },
  {
    id: 'diff.rewriteHistory',
    label: NAMES.editCommits,
    icon: History,
    group: 'act',
    when: ({ facts }) => facts.ahead > 0 && facts.pr !== 'merged',
    blockedReason: ({ facts }) =>
      facts.isRebasing ? 'Finish or abort the rebase first.' : dirtyReason({ facts }),
    slot: () => 'secondary',
    run: ({ facts, env }) => env.getState().openRewriteHistory(facts.sessionId, facts.worktreePath),
  },
  {
    id: 'diff.changeBase',
    label: 'Change base branch…',
    icon: GitCompare,
    group: 'act',
    when: ({ facts }) => !facts.isRebasing && facts.isRepo && !hasPr({ facts }),
    run: ({ facts }) => {
      dispatchAfterNavigation({
        name: diffEventName({ name: DIFF_CHANGE_BASE_EVENT, sessionId: facts.sessionId }),
      });
    },
  },
  {
    id: 'diff.restoreBackup',
    label: 'Previous versions…',
    icon: ArchiveRestore,
    group: 'act',
    when: ({ facts }) => facts.ahead > 0,
    blockedReason: dirtyReason,
    run: ({ facts, env }) => {
      env.getState().openRewriteHistory(facts.sessionId, facts.worktreePath);
      dispatchAfterNavigation({
        name: diffEventName({ name: HISTORY_SHOW_BACKUPS_EVENT, sessionId: facts.sessionId }),
      });
    },
  },
  {
    ...MOUNT_CLEAN_UP_ACTION,
    id: 'diff.removeWorktree',
    label: NAMES.deleteFolderAndBranch,
    icon: CONCEPT_ICONS.delete,
    when: ({ facts }) => facts.pr === 'merged' && !facts.isClosed && facts.worktreePath !== null,
    blockedReason: ({ facts }) => facts.blockers[0] ?? null,
    slot: () => 'primary',
    pendingLabel: () => 'Deleting…',
    doneLabel: () => 'Folder and branch deleted.',
    confirm: ({ facts }) => ({
      title: 'Delete the folder and the branch?',
      description: 'Stops and says why if work is uncommitted or unpushed.',
      confirmLabel: NAMES.deleteFolderAndBranch,
      role: 'danger',
      ...mountCleanUpWordsOf({ facts }),
    }),
  },
  {
    id: 'diff.archiveSession',
    label: 'Archive session',
    icon: CONCEPT_ICONS.archive,
    group: 'danger',
    isUndoable: true,
    when: ({ facts }) => facts.pr === 'merged',
    slot: ({ facts }) => (facts.isClosed || facts.worktreePath === null ? 'primary' : 'menu'),
    confirm: ({ facts }) =>
      (facts.runningAgentCount ?? 0) === 0
        ? null
        : archiveConfirmOf({ sessionCount: 1, runningAgentCount: facts.runningAgentCount ?? 0 }),
    run: async ({ facts, env }) => {
      const session = sessionById(env.getState().sessions, facts.sessionId);
      if (session === undefined) {
        throw new Error('The session stays where it was.');
      }
      const { failed } = await archiveSessions({
        sessions: [session],
        ...lifecyclePortsOf({ env }),
      });
      if (failed.length > 0) {
        throw new Error('The session stays where it was.');
      }
    },
  },
  {
    id: 'diff.copySetupFiles',
    ...VERBS.copySetupFiles,
    group: 'act',
    when: ({ facts }) => facts.isRepo && facts.pr !== 'merged' && facts.worktreePath !== null,
    run: ({ facts, env }) =>
      copySetupFilesAndTell({ env, sessionId: facts.sessionId, mountId: facts.mountId }),
  },
  {
    id: 'diff.copyBranch',
    label: 'Copy branch name',
    icon: Copy,
    group: 'copy',
    when: ({ facts }) => facts.branch !== '',
    run: ({ facts, env }) => env.copyText({ text: facts.branch }),
  },
  {
    id: 'diff.copyPatch',
    label: 'Copy patch',
    icon: Copy,
    group: 'copy',
    when: ({ facts }) => facts.patch !== '' && (facts.ahead > 0 || facts.dirty > 0),
    run: ({ facts, env }) => env.copyText({ text: facts.patch }),
  },
];

export const DIFF_KIND: ObjectKindDefinition<DiffActionTarget, DiffFacts> = {
  noun: 'diff',
  facts: ({ state, target }) => {
    const mount = selectMountForPath({
      state,
      sessionId: target.sessionId,
      path: target.worktreePath,
    });
    if (mount === null || mount.mountId === undefined) {
      return null;
    }
    const facts = mountFactsFor({
      state,
      sessionId: target.sessionId,
      mountId: mount.mountId,
      status: target.status,
      remoteKind: target.remoteKind,
    });
    return facts === null
      ? null
      : {
          ...facts,
          patch: target.patch,
          rebaseConflicts: target.rebaseConflicts,
          runningAgentCount: runningAgentCountOf({ state, sessionId: target.sessionId }),
        };
  },
  actions: DIFF_ACTIONS,
};
