import { isGithubUnreachable } from '@goodboy/core/github';
import { formatError } from '@goodboy/ui';

export const GITHUB_UNREACHABLE =
  "Couldn't reach GitHub. Check your connection, then refresh again.";

type Params = {
  readonly error: unknown;
};

export const githubRequestErrorOf = ({ error }: Params): string =>
  isGithubUnreachable({ error }) ? GITHUB_UNREACHABLE : formatError(error);
