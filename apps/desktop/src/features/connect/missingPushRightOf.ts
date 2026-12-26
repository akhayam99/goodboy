import type { GithubRight } from '../integrations/github/signIn';

type Params = {
  readonly message: string;
};

const WORKFLOW = 'without `workflow` scope';

export const missingPushRightOf = ({ message }: Params): GithubRight | null =>
  message.includes(WORKFLOW) ? 'workflow' : null;
