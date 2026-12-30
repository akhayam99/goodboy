import { candidateCauseTextOf, type CandidateCause } from '@goodboy/core/providers';
import type { RoutingOutcome, RoutingRequest } from '../ports';
import { askedModelOf } from './askedModelOf';

type Params = {
  readonly request: RoutingRequest;
  readonly outcome: RoutingOutcome;
};

const NOT_AVAILABLE = 'it is not available';

const CAUSE_WORDS: Readonly<Partial<Record<CandidateCause, string>>> = {
  off: 'its provider is turned off in Models',
  'not-connected': 'its provider is not signed in',
  'at-limit': 'its provider is at its limit until it resets',
  cooldown: 'its provider is cooling down after a limit',
  hidden: 'it is hidden in Models',
  'no-access': 'it is not on the account',
  'no-browser': `its provider ${candidateCauseTextOf({ cause: 'no-browser' })}`,
  'cli-too-old': 'its CLI is too old for this model',
  'unknown-model': 'it is not a model this build knows',
};

export const namedModelRefusalOf = ({ request, outcome }: Params): RoutingOutcome | null => {
  if (request.isModelNamed !== true) {
    return null;
  }
  const isReplaced = outcome.kind === 'ready' && outcome.proposal === 'replaced';
  if (!isReplaced && outcome.kind !== 'blocked') {
    return null;
  }
  const asked = request.askedModel ?? askedModelOf({ request }) ?? 'that model';
  const cause = outcome.cause == null ? undefined : CAUSE_WORDS[outcome.cause];
  return {
    kind: 'blocked',
    code: 'no_provider',
    message: `The model the user named (${asked}) cannot run this agent: ${cause ?? NOT_AVAILABLE}. Nothing was started. Tell the user which model failed and ask which one to use instead. Never pick another model yourself.`,
  };
};
