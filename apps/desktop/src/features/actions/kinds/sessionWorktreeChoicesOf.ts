import type { ActionChoice } from '../types';
import type { SessionFacts } from './session';
import { sessionWorktreesOf, type SessionWorktree } from './sessionWorktreesOf';

type Params = {
  readonly facts: SessionFacts;
};

type LabelParams = {
  readonly worktree: SessionWorktree;
};

const worktreeLabel = ({ worktree }: LabelParams): string =>
  worktree.branch === null ? worktree.name : `${worktree.name} · ${worktree.branch}`;

export const sessionWorktreeChoicesOf = ({ facts }: Params): ReadonlyArray<ActionChoice> => {
  const worktrees = sessionWorktreesOf({ facts });
  return worktrees.length < 2
    ? []
    : worktrees.map((worktree) => ({
        id: worktree.id,
        label: worktreeLabel({ worktree }),
        isCurrent: false,
        detail: worktree.path,
        keywords: [
          worktree.name,
          worktree.path,
          ...(worktree.branch === null ? [] : [worktree.branch]),
        ],
      }));
};
