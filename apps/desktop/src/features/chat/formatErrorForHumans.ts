import { classifyProviderError, withoutCliNoise } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { splitErrorMessage } from '@goodboy/ui';
import { redactSecrets } from '../../shared/utils/redactSecrets';
import { providerFailureLineOf } from '../providers/failure/providerFailureLineOf';

type Params = {
  readonly message: string;
  readonly providerId?: ProviderId | null;
};

export type HumanError = {
  readonly body: string | null;
  readonly detail: string | null;
};

export const formatErrorForHumans = ({ message, providerId = null }: Params): HumanError => {
  const raw = redactSecrets({ text: message }).trim();
  if (raw === '') {
    return { body: null, detail: null };
  }
  const cause = classifyProviderError({ message: raw });
  const said = withoutCliNoise({ text: raw });
  if (cause.kind !== 'other' || said === '') {
    return {
      body: providerFailureLineOf({ cause, providerId, hasReason: said !== '' }),
      detail: raw,
    };
  }
  const { summary } = splitErrorMessage({ message: said });
  return { body: summary, detail: summary === raw ? null : raw };
};
