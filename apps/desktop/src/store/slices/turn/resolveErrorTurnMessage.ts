import { classifyProviderError, catalogModelForId, withoutCliNoise } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { encodeAuthRequiredMessage, encodeCliTooOldMessage } from '../../../features/chat/turn';
import { providerFailureLineOf } from '../../../features/providers/failure/providerFailureLineOf';
import { PROVIDER_LABEL } from '../../../features/providers/providerLabel';

type Params = {
  message: string;
  providerId: ProviderId;
  identity: string | null;
  model?: string | null;
  fallbackModel?: string | null;
};

type ModelKeyParams = {
  readonly providerId: ProviderId;
  readonly model: string | null;
};

const modelKeyFor = ({ providerId, model }: ModelKeyParams): string | null =>
  model === null
    ? null
    : (catalogModelForId({ provider: providerId, modelId: model })?.key ?? null);

export const resolveErrorTurnMessage = ({
  message,
  providerId,
  identity,
  model = null,
  fallbackModel = null,
}: Params): string => {
  const classification = classifyProviderError({ message });

  switch (classification.kind) {
    case 'authentication':
      return encodeAuthRequiredMessage({ providerId, identity, detail: message });
    case 'model_not_available':
      return classification.action === 'enable_max_mode'
        ? `The model "${classification.model}" requires Max Mode. Enable Max Mode or choose another model.`
        : `The model "${classification.model}" is not available with this ${PROVIDER_LABEL[providerId]} account. Choose a model supported by your account.`;
    case 'cli_too_old': {
      const { installedVersion, requiredVersion } = classification;
      if (installedVersion === null || requiredVersion === null) {
        return message;
      }
      return encodeCliTooOldMessage({
        providerId,
        modelKey: modelKeyFor({ providerId, model }),
        installedVersion,
        requiredVersion,
        fallbackModelKey: modelKeyFor({ providerId, model: fallbackModel }),
        detail: message,
      });
    }
    case 'other':
      return withoutCliNoise({ text: message }) === ''
        ? `${providerFailureLineOf({ cause: classification, providerId, hasReason: false })}\n${message}`
        : message;
    case 'rate_limit':
    case 'usage_limit':
    case 'unreachable':
    case 'timeout':
    case 'context_full':
      return message;
    case 'read_only_unheld':
      return providerFailureLineOf({ cause: classification, providerId, hasReason: true });
    default: {
      const exhaustive: never = classification;
      return exhaustive;
    }
  }
};
