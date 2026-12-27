import { isDestroyingLabel, type ButtonIntent } from '@goodboy/ui';
import { isStopVerb } from './isStopVerb';

type Params = {
  readonly verb: string;
};

const CAUTION_VERBS: ReadonlySet<string> = new Set([
  'diff.rebase',
  'mount.rebase',
  'session.rebaseAll',
  'diff.rewriteHistory',
  'mount.rewriteHistory',
  'rebase',
  'rebase all',
  'force push',
  'push over origin',
  'reset',
  'abort rebase',
  'undo rebase',
  'retry rebase',
  'rebase on their commits',
  'diff.abortRebase',
  'mount.abortRebase',
  'mount.abortRebaseConflict',
  'session.abortRebaseAll',
  'commit.squashDown',
  'commit.foldDown',
]);

const DESTRUCTIVE_VERBS: ReadonlySet<string> = new Set([
  'mount.cleanUp',
  'project.detach',
  'project.closeAndDetach',
  'port.forceStop',
  'archive and remove',
  'clear site data',
  'clear browser data',
]);

const PRIMARY_VERBS: ReadonlySet<string> = new Set([
  'diff.push',
  'mount.push',
  'review.push',
  'diff.createPullRequest',
  'diff.bringOriginIn',
  'diff.resolveConflicts',
  'mount.createPullRequest',
  'pullRequest.create',
  'pullRequest.merge',
  'session.review',
  'session.startRun',
  'record.launch',
  'diff.continueRebase',
  'push',
  'open pr',
  'open pull request',
  'create pr',
  'create pull request',
  'merge',
  'review',
  'run',
  'run all',
  'continue',
  'join call',
]);

export const actionIntentOf = ({ verb }: Params): ButtonIntent => {
  if (
    isStopVerb({ verb }) ||
    DESTRUCTIVE_VERBS.has(verb) ||
    DESTRUCTIVE_VERBS.has(verb.toLowerCase()) ||
    isDestroyingLabel({ label: verb.split('.').at(-1) ?? verb })
  ) {
    return 'destructive';
  }
  if (CAUTION_VERBS.has(verb) || CAUTION_VERBS.has(verb.toLowerCase())) {
    return 'caution';
  }
  if (PRIMARY_VERBS.has(verb) || PRIMARY_VERBS.has(verb.toLowerCase())) {
    return 'primary';
  }
  return 'neutral';
};
