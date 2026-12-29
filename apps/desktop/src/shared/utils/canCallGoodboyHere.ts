import { canCallGoodboy } from '@goodboy/core/query-call';
import type { ProviderId } from '@goodboy/types';
import { isWindows } from '../platform/isWindows';

type Params = {
  readonly provider: ProviderId;
};

export const canCallGoodboyHere = ({ provider }: Params): boolean =>
  canCallGoodboy({ provider, isWindows: isWindows() });
