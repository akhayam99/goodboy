import type { MountId, SessionProjectMount } from '@goodboy/types';
import { lensPlace } from '../../../store/slices/navigation/canonicalLocation';
import { openSessionTerminal } from '../../terminal/openSessionTerminal';
import { ALL_CHOICES_ID, type ActionChoice, type ActionDefinition } from '../types';
import { copySetupFilesAndTell } from './copySetupFilesAndTell';
import type { SessionFacts } from './session';
import { sessionWorktreeChoicesOf } from './sessionWorktreeChoicesOf';
import { sessionWorktreesOf } from './sessionWorktreesOf';
import { VERBS } from '../../../shared/utils/verbs';

type FactsParams = {
  readonly facts: SessionFacts;
};

type TextParams = FactsParams & {
  readonly choice: string | null;
};

const worktreeChoices = ({ facts }: FactsParams): ReadonlyArray<ActionChoice> => {
  const worktrees = sessionWorktreesOf({ facts });
  return worktrees.length < 2
    ? []
    : [
        ...worktrees.map((worktree) => ({
          id: worktree.id,
          label: worktree.name,
          isCurrent: false,
          detail:
            worktree.branch === null ? worktree.path : `${worktree.branch} · ${worktree.path}`,
          keywords: worktree.branch === null ? [worktree.path] : [worktree.branch, worktree.path],
        })),
        {
          id: ALL_CHOICES_ID,
          label: 'Copy all paths',
          isCurrent: false,
          detail: 'One per line',
        },
      ];
};

type BranchMount = SessionProjectMount & {
  readonly mountId: MountId;
};

const branchMountsOf = ({ facts }: FactsParams): ReadonlyArray<BranchMount> =>
  facts.mounts.flatMap((mount) =>
    mount.mountId === undefined || mount.branch === '' || mount.worktreePath === ''
      ? []
      : [{ ...mount, mountId: mount.mountId }],
  );

const branchChoices = ({ facts }: FactsParams): ReadonlyArray<ActionChoice> => {
  const mounts = branchMountsOf({ facts });
  return mounts.length < 2
    ? []
    : mounts.map((mount) => ({
        id: mount.mountId,
        label: `${mount.mountName} · ${mount.branch}`,
        isCurrent: false,
        keywords: [mount.mountName, mount.branch],
      }));
};

const worktreeTextFor = ({ facts, choice }: TextParams): string | null => {
  const worktrees = sessionWorktreesOf({ facts });
  if (choice === ALL_CHOICES_ID) {
    return worktrees.map((worktree) => worktree.path).join('\n');
  }
  if (choice === null) {
    return worktrees[0]?.path ?? null;
  }
  return worktrees.find((worktree) => worktree.id === choice)?.path ?? null;
};

export const SESSION_WORKTREE_ACTIONS: ReadonlyArray<ActionDefinition<SessionFacts>> = [
  {
    id: 'session.openWorktreeTerminal',
    ...VERBS.openInTerminal,
    group: 'open',
    placement: 'palette',
    when: ({ facts }) => !facts.isArchived && sessionWorktreesOf({ facts }).length > 0,
    choices: sessionWorktreeChoicesOf,
    run: ({ facts, env, choice }) => {
      const worktrees = sessionWorktreesOf({ facts });
      const picked = worktrees.find((worktree) => worktree.id === choice) ?? worktrees[0];
      if (picked === undefined) {
        return;
      }
      const state = env.getState();
      if (state.currentSessionId !== facts.sessionId) {
        state.navigate({ to: lensPlace({ state, sessionId: facts.sessionId, lens: null }) });
      }
      openSessionTerminal({ state, sessionId: facts.sessionId, cwd: picked.path });
    },
  },
  {
    id: 'session.copySetupFiles',
    ...VERBS.copySetupFiles,
    group: 'act',
    placement: 'palette',
    when: ({ facts }) => !facts.isArchived && branchMountsOf({ facts }).length > 0,
    choices: branchChoices,
    run: ({ facts, env, choice }) => {
      const mounts = branchMountsOf({ facts });
      const picked = choice === null ? mounts[0] : mounts.find((mount) => mount.mountId === choice);
      if (picked === undefined) {
        return 'unchanged';
      }
      return copySetupFilesAndTell({
        env,
        sessionId: facts.sessionId,
        mountId: picked.mountId,
      });
    },
  },
  {
    id: 'session.copyWorktreePath',
    ...VERBS.copyWorktreePath,
    group: 'copy',
    placement: 'palette',
    when: ({ facts }) => sessionWorktreesOf({ facts }).length > 0,
    choices: worktreeChoices,
    run: ({ facts, env, choice }) => {
      const text = worktreeTextFor({ facts, choice });
      if (text === null) {
        return;
      }
      return env.copyText({ text });
    },
  },
];
