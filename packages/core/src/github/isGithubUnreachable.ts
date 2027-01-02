import { classifyGhFailure } from './classifyGhFailure';
import { GhCliError } from './gh';

type Params = {
  readonly error: unknown;
};

export const isGithubUnreachable = ({ error }: Params): boolean =>
  error instanceof GhCliError && classifyGhFailure({ stderr: error.stderr }) === 'network';
