import { normalizeHostUrl } from '../integrations/shared/normalizeHostUrl';

type Params = {
  readonly host: string;
  readonly userId: string;
};

export const gitlabAccountKeyOf = ({ host, userId }: Params): string =>
  `${normalizeHostUrl({ input: host, fallback: host })}#${userId}`;
