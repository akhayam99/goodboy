import type { SessionExternalTask } from '@goodboy/types';
import { isPrivateSlackTask } from '../../../features/integrations/slack/isPrivateSlackTask';

type Params = {
  readonly tasks: ReadonlyArray<Pick<SessionExternalTask, 'provider' | 'identifier' | 'title'>>;
};

export const branchIdentifiersOf = ({ tasks }: Params): ReadonlyArray<string> =>
  tasks.filter((task) => !isPrivateSlackTask({ task })).map(({ identifier }) => identifier);
