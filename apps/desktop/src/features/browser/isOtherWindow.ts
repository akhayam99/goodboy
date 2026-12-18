import { toCommandError } from '../../shared/lib/invokeCommand';

type Params = {
  readonly error: unknown;
};

export const isOtherWindow = ({ error }: Params): boolean =>
  toCommandError(error).message === 'other-window';
