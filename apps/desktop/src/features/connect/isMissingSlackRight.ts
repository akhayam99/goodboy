import { toCommandError } from '../../shared/lib/invokeCommand';

type Params = {
  readonly error: unknown;
};

export const isMissingSlackRight = ({ error }: Params): boolean =>
  toCommandError(error).message.includes('missing_scope');
