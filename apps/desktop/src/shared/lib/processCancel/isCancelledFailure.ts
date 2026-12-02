import { CommandError } from '../invokeCommand';
import { CancelledError } from './CancelledError';

type Params = {
  readonly error: unknown;
};

export const isCancelledFailure = ({ error }: Params): boolean =>
  error instanceof CancelledError || (error instanceof CommandError && error.kind === 'cancelled');
