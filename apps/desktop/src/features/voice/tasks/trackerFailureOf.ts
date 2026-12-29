import { classifyLookupError } from '../../integrations/issueCode/classifyLookupError';
import { NoPlaceError } from './hosts/NoPlaceError';
import type { TrackerFailure } from './types';

type Params = {
  readonly error: unknown;
};

export const trackerFailureOf = ({ error }: Params): TrackerFailure =>
  error instanceof NoPlaceError ? 'no-place' : classifyLookupError(error);
