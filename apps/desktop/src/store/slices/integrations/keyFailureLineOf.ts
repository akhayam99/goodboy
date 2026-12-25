import type { HostFailure } from '../../../shared/lib/hostFailure';

type Params = {
  readonly label: string;
  readonly failure: HostFailure | null;
};

type WaitParams = {
  readonly seconds: number | null;
};

const waitOf = ({ seconds }: WaitParams): string =>
  seconds === null ? 'a moment' : `${seconds} ${seconds === 1 ? 'second' : 'seconds'}`;

export const keyFailureLineOf = ({ label, failure }: Params): string => {
  if (failure === null) {
    return `Couldn't check this key with ${label}. Try again.`;
  }
  switch (failure.kind) {
    case 'bad_credentials':
      return `${label} didn't accept this key. Check it and try again.`;
    case 'denied':
      return `${label} knows this key, but the key lacks a right.`;
    case 'not_found':
      return `${label} took this key, but can't find what this workspace is connected to.`;
    case 'rate_limited':
      return `${label} asks to wait ${waitOf({ seconds: failure.retryAfterSeconds })}. Then try again.`;
    case 'network':
    case 'timeout':
      return `${label} didn't answer. Your key may be fine. Try again.`;
    case 'failed':
      return `${label} answered with an error. Try again in a while.`;
    default: {
      const unreachable: never = failure.kind;
      return unreachable;
    }
  }
};
