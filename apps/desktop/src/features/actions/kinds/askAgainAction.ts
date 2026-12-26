import { UserPlus } from '@goodboy/ui/icons';
import type { ActionDefinition } from '../types';
import type { PullRequestFacts } from './pullRequestFacts';
import { writePullRequest } from './writePullRequest';

type FactsOnly = { readonly facts: PullRequestFacts };

const MOST_NAMES = 2;

const askedPeopleOf = ({ facts }: FactsOnly): string =>
  facts.askAgain.length > MOST_NAMES
    ? `${facts.askAgain.length} people`
    : facts.askAgain.join(' and ');

export const ASK_AGAIN_ACTION: ActionDefinition<PullRequestFacts> = {
  id: 'pullRequest.askAgain',
  label: ({ facts }) => `Ask ${askedPeopleOf({ facts })} again`,
  icon: UserPlus,
  group: 'act',
  when: ({ facts }) => facts.phase === 'open' && facts.isOwn && facts.askAgain.length > 0,
  blockedReason: ({ facts }) => (facts.writeInFlight === null ? null : `${facts.writeInFlight}.`),
  slot: () => 'section',
  pendingLabel: ({ facts }) => `Asking ${askedPeopleOf({ facts })}…`,
  doneLabel: ({ facts }) => `Asked ${askedPeopleOf({ facts })} to review again.`,
  run: ({ facts, env }) =>
    writePullRequest({
      env,
      facts,
      task: ({ number, options }) =>
        env.getState().requestReview(facts.sessionId, number, facts.askAgain, options),
    }),
};
