import {
  readPullRequestBase,
  retargetPullRequest,
  type GhRunner,
  type GhRunOptions,
} from '@goodboy/core/github';
import type { AppStore } from '../../../store';

type Params = Readonly<{
  undoable: AppStore['undoable'];
  runner: GhRunner;
  repoSlug: string;
  prNumber: number;
  from: string;
  to: string;
  options: GhRunOptions;
}>;

export const offerRetargetUndo = ({
  undoable,
  runner,
  repoSlug,
  prNumber,
  from,
  to,
  options,
}: Params): void => {
  undoable({
    message: `Changed the base of pull request #${prNumber} from ${from} to ${to}`,
    conflictMessage: `The base of pull request #${prNumber} is no longer ${to}, so it was left as it is.`,
    undo: async () => {
      const current = await readPullRequestBase({ runner, repoSlug, prNumber, opts: options });
      if (!current.isOpen || current.base !== to) {
        return false;
      }
      await retargetPullRequest({ runner, repoSlug, prNumber, base: from, opts: options });
      return true;
    },
  });
};
