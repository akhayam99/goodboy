import type { SessionExternalTask } from '@goodboy/types';
import { PRIVATE_SLACK_TITLES } from './PRIVATE_SLACK_TITLES';

type Params = {
  readonly task: Pick<SessionExternalTask, 'provider' | 'identifier' | 'title'>;
};

const HIDDEN_TITLES: ReadonlySet<string> = new Set(Object.values(PRIVATE_SLACK_TITLES));

export const isPrivateSlackTask = ({ task: { provider, identifier, title } }: Params): boolean =>
  provider === 'slack' &&
  title !== '' &&
  (HIDDEN_TITLES.has(title) || !identifier.endsWith(` › ${title}`));
