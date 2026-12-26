import { PULL_REQUEST_NOUNS } from '@goodboy/core/review-source';
import { GitPullRequestCreate } from '@goodboy/ui/icons';
import { requestNounLabel } from '../../branch/requestNounLabel';
import { PrPushFailedError } from '../../../store/slices/github/PrPushFailedError';
import { SCRIBE_WRITING_REASON } from '../../../store/slices/scribe/scribeWritingReason';
import type { ActionDefinition, ActionEnv, ActionRunOutcome } from '../types';
import type { DiffFacts } from './diff';
import { settleRequest } from './gitRuns';
import { pushFailedError } from './pushFailedError';

type FactsParams = {
  readonly facts: DiffFacts;
};

type RunParams = FactsParams & {
  readonly env: ActionEnv;
};

const NOT_READ = "The branch isn't read yet. Try again in a moment.";

const openForm = async ({ facts, env }: RunParams): Promise<ActionRunOutcome> => {
  if (facts.createProvider === null) {
    return 'unchanged';
  }
  settleRequest({
    outcome: await env.getState().openMountRequest({
      sessionId: facts.sessionId,
      mountId: facts.mountId,
      provider: facts.createProvider,
    }),
  });
  return 'unchanged';
};

const open = async ({ facts, env }: RunParams): Promise<ActionRunOutcome> => {
  if (facts.createProvider === null) {
    return 'unchanged';
  }
  if (facts.head == null) {
    throw new Error(NOT_READ);
  }
  try {
    const outcome = await env.getState().openBranchRequest({
      sessionId: facts.sessionId,
      mountId: facts.mountId,
      provider: facts.createProvider,
      seen: { branch: facts.branch, headSha: facts.head },
    });
    if (outcome.kind === 'needs-form') {
      return openForm({ facts, env });
    }
    return outcome.kind === 'opened' ? 'done' : 'unchanged';
  } catch (error) {
    if (error instanceof PrPushFailedError) {
      throw pushFailedError({
        message: error.output,
        mountId: facts.mountId,
        isForce: false,
        confirmedOnlyOnline: null,
        confirmedRemoteSha: null,
      });
    }
    throw error;
  }
};

const requestNounOf = ({ facts }: FactsParams): string =>
  PULL_REQUEST_NOUNS[facts.createProvider ?? 'github'].long;

export const OPEN_REQUEST_ACTION: ActionDefinition<DiffFacts> = {
  id: 'diff.createPullRequest',
  label: ({ facts }) => `Open ${requestNounOf({ facts })}`,
  icon: GitPullRequestCreate,
  group: 'act',
  when: ({ facts }) =>
    facts.pr === null && facts.ahead > 0 && !facts.isRebasing && facts.createProvider !== null,
  blockedReason: ({ facts }) => (facts.isScribeWriting ? SCRIBE_WRITING_REASON : null),
  slot: () => 'primary',
  pendingLabel: () => 'The branch goes online…',
  doneLabel: ({ facts }) =>
    `${requestNounLabel({ host: facts.createProvider ?? 'github' })} opened.`,
  run: open,
};
