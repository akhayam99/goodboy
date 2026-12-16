import { brandId, type SessionId } from '@goodboy/types';
import { DIFF_KIND } from '../../actions/kinds/diff';
import { diffTargetOf } from '../../diff/diffTargetOf';
import type { AppStore } from '../../../store/store';
import type { ResolvedArgs } from '../resolvedArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import { diffActionCommand } from './diffActionCommand';
import { withSeenGuard } from './withSeenGuard';

type SeenParams = {
  readonly args: ResolvedArgs;
  readonly state: AppStore;
};

const pushSeenOf = ({ args, state }: SeenParams): string | null => {
  const session = args['session'];
  if (typeof session !== 'string') {
    return null;
  }
  const target = diffTargetOf({ state, sessionId: brandId<SessionId>({ value: session }) });
  const facts = target === null ? null : DIFF_KIND.facts({ state, target });
  return facts === null
    ? null
    : `${facts.branch}:${facts.unpushed}:${String(facts.isDiverged)}:${facts.behind}`;
};

const BRANCH_CHANGED = 'The branch changed since you saw it. Say it again.';

export const DIFF_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  diffActionCommand({
    actionId: 'diff.continueRebase',
    verb: 'Open a terminal to finish the rebase of',
    effect: 'navigate',
    phrases: {
      it: ['apri il terminale per finire il rebase'],
      en: ['open the terminal to finish the rebase'],
    },
  }),
  diffActionCommand({
    actionId: 'diff.openTerminal',
    verb: 'Open a terminal on',
    effect: 'navigate',
    phrases: {
      it: ['apri il terminale del branch'],
      en: ['open the terminal of the branch'],
    },
  }),
  diffActionCommand({
    actionId: 'diff.openInEditor',
    verb: 'Open the editor on',
    effect: 'navigate',
    phrases: {
      it: ["apri il branch nell'editor"],
      en: ['open the branch in the editor'],
    },
  }),
  diffActionCommand({
    actionId: 'diff.rebase',
    verb: 'Rebase',
    effect: 'write',
    unchanged: 'The branch was not rebased.',
    phrases: {
      it: ['fai il rebase del branch', 'ribasa il branch sul base'],
      en: ['rebase the branch', 'rebase on the base branch'],
      es: ['haz rebase de la rama'],
      fr: ['fais un rebase de la branche'],
      de: ['rebase den branch'],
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
    actionId: 'diff.createPullRequest',
    verb: 'Create the pull request for',
    effect: 'host',
    unchanged: 'No pull request was created.',
    keptNoun: 'create',
    phrases: {
      it: ['crea la pull request del branch', 'apri la pull request sul sito per il branch'],
      en: ['create the pull request for the branch', 'open a pull request for the branch'],
      es: ['crea la pull request de la rama'],
      fr: ['crée la pull request de la branche'],
      de: ['erstelle den pull request für den branch'],
    },
  }),
  diffActionCommand({
    actionId: 'diff.abortRebase',
    verb: 'Abort the rebase of',
    effect: 'write',
    unchanged: 'The rebase is still going.',
    keptNoun: 'abort',
    phrases: {
      it: ['annulla il rebase', 'interrompi il rebase'],
      en: ['abort the rebase', 'stop the rebase'],
    },
  }),
  diffActionCommand({
    actionId: 'diff.rewriteHistory',
    verb: 'Edit the commits of',
    effect: 'navigate',
    phrases: {
      it: ['modifica i commit del branch', 'riscrivi la storia del branch'],
      en: ['edit the commits of the branch', 'rewrite the branch history'],
    },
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
  diffActionCommand({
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
  diffActionCommand({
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
];
