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
        : `${result.host} answered ${result.status} for its model list. Nothing was saved.`;
    case 'unreachable':
      return `${result.host} did not answer. Nothing was saved.`;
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
