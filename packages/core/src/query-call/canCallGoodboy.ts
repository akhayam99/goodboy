import type { ProviderId } from '@goodboy/types';
import { providerFlags } from '../providers/providerFlags';

type Params = {
  readonly provider: ProviderId;
  readonly isWindows: boolean;
};

export const canCallGoodboy = ({ provider, isWindows }: Params): boolean =>
  !isWindows || providerFlags({ id: provider }).canCallGoodboyOnWindows;
