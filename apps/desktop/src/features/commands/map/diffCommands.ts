import { brandId, type SessionId } from '@goodboy/types';
import { DIFF_KIND } from '../../actions/kinds/diff';
import { diffTargetOf } from '../../diff/diffTargetOf';
import { selectDisplayedMount } from '../../../store/slices/project-mounts/selectors';
import type { AppStore } from '../../../store/store';
import type { ResolvedArgs } from '../resolvedArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import { DIFF_NEXT_FILE } from './diffNextFile';
import { DIFF_OPEN_FILE } from './diffOpenFile';
import { DIFF_PREV_FILE } from './diffPrevFile';
import { diffActionCommand } from './diffActionCommand';
import { withSeenGuard } from './withSeenGuard';

type SeenParams = {
  readonly args: ResolvedArgs;
  readonly state: AppStore;
};

const mountSeenOf = ({ args, state }: SeenParams): string | null => {
  const session = args['session'];
  const mount =
    typeof session === 'string'
      ? selectDisplayedMount({ state, sessionId: brandId<SessionId>({ value: session }) })
      : null;
  return mount === null ? null : `${mount.mountId}:${mount.worktreePath}:${mount.branch}`;
};

const pushSeenOf = ({ args, state }: SeenParams): string | null => {
  const session = args['session'];
  if (typeof session !== 'string') {
    return null;
  }
  const mount = mountSeenOf({ args, state });
  const target = diffTargetOf({ state, sessionId: brandId<SessionId>({ value: session }) });
  const facts = target === null ? null : DIFF_KIND.facts({ state, target });
  return facts === null || mount === null
    ? null
    : `${mount}:${facts.unpushed}:${String(facts.isDiverged)}:${facts.behind}`;
};

const BRANCH_CHANGED = 'The branch changed since you saw it. Say it again.';

export const DIFF_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  DIFF_OPEN_FILE,
  DIFF_NEXT_FILE,
  DIFF_PREV_FILE,
  diffActionCommand({
    actionId: 'diff.continueRebase',
    verb: 'Open a terminal to finish the rebase of',
    effect: 'navigate',
    phrases: {
      it: ['apri il terminale per finire il rebase'],
      en: ['open the terminal to finish the rebase'],
    },
  }),
  withSeenGuard({
    command: diffActionCommand({
      actionId: 'diff.push',
      verb: 'Push',
      effect: 'host',
      unchanged: 'Nothing was pushed.',
      keptNoun: 'push',
      phrases: {
        it: ['pusha il branch', 'fai il push del branch', 'pusha i commit'],
        en: ['push the branch', 'push my commits'],
        es: ['haz push de la rama'],
        fr: ['pousse la branche'],
        de: ['pushe den branch'],
      },
    }),
    seenOf: pushSeenOf,
    changed: BRANCH_CHANGED,
  }),
  diffActionCommand({
    actionId: 'diff.changeBase',
    verb: 'Change the base branch of',
    effect: 'navigate',
    isOnBranchPage: true,
    phrases: {
      it: ['cambia il branch base'],
      en: ['change the base branch'],
    },
  }),
  diffActionCommand({
    actionId: 'diff.restoreBackup',
    verb: 'Show the previous versions of',
    effect: 'navigate',
    phrases: {
      it: ['mostra le versioni precedenti del branch'],
      en: ['show the previous versions of the branch'],
    },
  }),
  withSeenGuard({
    command: diffActionCommand({
      actionId: 'diff.removeWorktree',
      verb: 'Remove the worktree of',
      effect: 'delete',
      unchanged: 'The worktree is still there.',
      keptNoun: 'worktree',
      phrases: {
        it: ['rimuovi il worktree del branch mergiato'],
        en: ['remove the worktree of the merged branch'],
      },
    }),
    seenOf: mountSeenOf,
    changed: BRANCH_CHANGED,
  }),
  withSeenGuard({
    command: diffActionCommand({
      actionId: 'diff.archiveSession',
      verb: 'Archive the merged session of',
      effect: 'write',
      undo: 'toast',
      restoredText: 'Session restored',
      unchanged: 'The session stays where it was.',
      phrases: {
        it: ['archivia la sessione mergiata'],
        en: ['archive the merged session'],
      },
    }),
    seenOf: mountSeenOf,
    changed: BRANCH_CHANGED,
  }),
];
