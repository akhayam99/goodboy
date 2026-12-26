import { toCommandError } from '../../shared/lib/invokeCommand';
import type { ConnectFailure } from './connectPhase';

type Params = {
  readonly error: unknown;
};

const FALLBACK_WAIT_SECONDS = 30;

export const connectFailureOf = ({ error }: Params): ConnectFailure => {
  const { kind, failure } = toCommandError(error);
  if (kind === 'insecure_host' || kind === 'invalid_input') {
    return { kind: 'insecure' };
  }
  if (failure === null) {
    return { kind: 'hostError' };
  }
  switch (failure.kind) {
    case 'bad_credentials':
      return { kind: 'refused' };
    case 'denied':
      return { kind: 'denied' };
    case 'not_found':
      return { kind: 'notFound' };
    case 'rate_limited':
      return { kind: 'waiting', seconds: failure.retryAfterSeconds ?? FALLBACK_WAIT_SECONDS };
    case 'network':
    case 'timeout':
      return { kind: 'noAnswer' };
    case 'failed':
      return { kind: 'hostError' };
    default: {
      const unreachable: never = failure.kind;
      return unreachable;
    }
  }
};
