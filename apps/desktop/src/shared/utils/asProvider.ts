import type { ProviderId } from '@goodboy/types';
import { isProviderId } from '@goodboy/types/helpers';

type Params = {
  readonly value: string | undefined | null;
};

export const asProvider = ({ value }: Params): ProviderId | null =>
  value != null && isProviderId(value) ? value : null;
