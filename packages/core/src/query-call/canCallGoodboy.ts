import type { ProviderId } from '@goodboy/types';

type Params = {
  readonly provider: ProviderId;
  readonly isWindows: boolean;
};

export const canCallGoodboy = ({ provider, isWindows }: Params): boolean =>
  !isWindows || provider !== 'codex';
