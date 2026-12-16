import type { RoutingOutcome, RoutingRequest } from '../ports';
import { askedModelOf } from './askedModelOf';

type Params = {
  readonly request: RoutingRequest;
  readonly outcome: RoutingOutcome;
};

const NOT_AVAILABLE = 'it is not available';

export const namedModelRefusalOf = ({ request, outcome }: Params): RoutingOutcome | null => {
  if (request.isModelNamed !== true) {
    return null;
  }
  const isReplaced = outcome.kind === 'ready' && outcome.proposal === 'replaced';
  if (!isReplaced && outcome.kind !== 'blocked') {
    return null;
  }
  const asked = request.askedModel ?? askedModelOf({ request }) ?? 'that model';
  const cause =
    outcome.kind === 'ready' && outcome.cause != null
      ? outcome.cause.split('-').join(' ')
      : NOT_AVAILABLE;
  return {
    kind: 'blocked',
    code: 'no_provider',
    message: `The model the user named (${asked}) cannot run this agent: ${cause}. Nothing was started. Tell the user which model failed and ask which one to use instead. Never pick another model yourself.`,
  };
};
