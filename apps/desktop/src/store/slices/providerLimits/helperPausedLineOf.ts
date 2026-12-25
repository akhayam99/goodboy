import type { SessionId } from '@goodboy/types';
import { providersOutLineOf } from '../../../features/providers/failure/providersOutLineOf';
import { helperProvidersOutOf } from './helperProvidersOutOf';
import type { GetFn } from '../../slice-types';

type Params = {
  readonly get: GetFn;
  readonly sessionId: SessionId;
};

export const helperPausedLineOf = ({ get, sessionId }: Params): string => {
  const outs = helperProvidersOutOf({ get, sessionId });
  return outs.length === 0 ? 'No provider can summarize right now.' : providersOutLineOf({ outs });
};
