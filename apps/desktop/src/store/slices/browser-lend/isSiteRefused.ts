import { toCommandError } from '../../../shared/lib/invokeCommand';

type Params = {
  readonly error: unknown;
};

export const isSiteRefused = ({ error }: Params): boolean =>
  toCommandError(error).message === 'site-refused';
