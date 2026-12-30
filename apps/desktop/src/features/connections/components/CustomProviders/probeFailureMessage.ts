import type { CustomProbeResult } from './probeCustomProvider';

type Params = {
  readonly result: Exclude<CustomProbeResult, { readonly kind: 'ok' }>;
};

const REFUSED_STATUSES = [401, 403];

export const probeFailureMessage = ({ result }: Params): string => {
  switch (result.kind) {
    case 'refused':
      return REFUSED_STATUSES.includes(result.status)
        ? `${result.host} answered ${result.status}: it refused the key. Nothing was saved.`
        : `${result.host} answered ${result.status}. Nothing was saved.`;
    case 'unreachable':
      return `${result.host} didn't answer. Nothing was saved.`;
    case 'tooLarge':
      return `${result.host} sent a model list larger than ${result.limitMb} MB. Nothing was saved.`;
    case 'badAnswer':
      return `${result.host} answered, but not with a model list. Nothing was saved.`;
    case 'invalidUrl':
      return result.reason;
    default: {
      const exhaustive: never = result;
      return exhaustive;
    }
  }
};
