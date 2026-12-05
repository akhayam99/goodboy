import type { ProviderId } from '../provider-registry';
import { isProviderId } from './isProviderId';

type Params = {
  readonly value: string;
};

export const providerIdOf = ({ value }: Params): ProviderId =>
  isProviderId(value) ? value : 'acp';
