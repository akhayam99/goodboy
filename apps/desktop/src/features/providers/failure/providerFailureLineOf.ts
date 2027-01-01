import type { ProviderErrorClassification } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { CLI_LABEL } from '../cliLabel';
import { formatLimitReset } from '../limits/formatLimitReset';
import { PROVIDER_LABEL } from '../providerLabel';
import { readOnlyUnheldLineOf } from './readOnlyUnheldLineOf';

type Params = {
  readonly cause: ProviderErrorClassification;
  readonly providerId: ProviderId | null;
  readonly hasReason: boolean;
  readonly nowMs?: number;
};

export const providerFailureLineOf = ({
  cause,
  providerId,
  hasReason,
  nowMs = Date.now(),
}: Params): string => {
  const name = providerId === null ? 'The provider' : PROVIDER_LABEL[providerId];
  const cli = providerId === null ? 'CLI' : CLI_LABEL[providerId];
  switch (cause.kind) {
    case 'authentication':
      return `${name} isn't signed in.`;
    case 'model_not_available':
      return `The model "${cause.model}" isn't available with this account. Pick another model.`;
    case 'cli_too_old':
      return cause.requiredVersion === null
        ? `This model needs a newer ${cli}. Update it in Providers.`
        : `This model needs ${cli} ${cause.requiredVersion} or newer. You have ${cause.installedVersion ?? 'an older one'}.`;
    case 'rate_limit':
      return `${name} is limiting requests right now. Wait a moment, then retry.`;
    case 'usage_limit': {
      if (cause.isOutOfCredit === true) {
        return `${name} is out of credit. Add credit, then retry.`;
      }
      const until =
        cause.resetAtMs === undefined
          ? ''
          : formatLimitReset({ iso: new Date(cause.resetAtMs).toISOString(), nowMs });
      return until === '' ? `${name} is at its limit.` : `${name} is at its limit until ${until}.`;
    }
    case 'unreachable':
      return `${name} couldn't be reached. Check your connection, then retry.`;
    case 'timeout':
      return `${name} took too long to answer.`;
    case 'context_full':
      return `This is too long for ${name}. Send a shorter message, or start a new agent.`;
    case 'read_only_unheld':
      return readOnlyUnheldLineOf({ name, reason: cause.reason });
    case 'other':
      return hasReason ? `${name} stopped with an error.` : `${name} stopped without a reason.`;
    default: {
      const exhaustive: never = cause;
      return exhaustive;
    }
  }
};
