import { formatError } from '@goodboy/ui';
import { HelperTaskError } from '../../../../features/providers/failure/HelperTaskError';
import type { UtteranceRoute } from '../utteranceRoute';

type Params = {
  readonly error: unknown;
};

export const failedRouteOf = ({ error }: Params): UtteranceRoute =>
  error instanceof HelperTaskError
    ? { kind: 'failed', reason: error.message, failure: error.failure }
    : { kind: 'failed', reason: formatError(error) };
