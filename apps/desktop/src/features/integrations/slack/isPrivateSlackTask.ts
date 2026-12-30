import type { SessionExternalTask } from '@goodboy/types';

type Params = {
  readonly task: Pick<SessionExternalTask, 'provider' | 'identifier' | 'title'>;
};

export const isPrivateSlackTask = ({ task: { provider, identifier, title } }: Params): boolean =>
  provider === 'slack' && title !== '' && !identifier.endsWith(` › ${title}`);
