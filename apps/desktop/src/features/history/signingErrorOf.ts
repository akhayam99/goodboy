import { CommandError } from '../../shared/lib/invokeCommand';

type Params = {
  readonly error: unknown;
};

export const signingErrorOf = ({ error }: Params): Error | null =>
  error instanceof CommandError && error.kind === 'not_signed'
    ? new Error(
        `Git couldn't sign the new commits, so your branch stays as it was. ${error.message}`,
        { cause: error },
      )
    : null;
