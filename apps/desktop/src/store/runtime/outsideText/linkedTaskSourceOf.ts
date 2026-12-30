import type { SessionExternalTask } from '@goodboy/types';
import { isPrivateSlackTask } from '../../../features/integrations/slack/isPrivateSlackTask';
import { taskSourceOf } from './taskSourceOf';

type Params = {
  readonly task: Pick<SessionExternalTask, 'provider' | 'identifier' | 'title'>;
};

export const linkedTaskSourceOf = ({ task }: Params): string =>
  taskSourceOf({ identifier: isPrivateSlackTask({ task }) ? '' : task.identifier });
