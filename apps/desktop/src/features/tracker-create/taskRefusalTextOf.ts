import type { CommandError } from '../../shared/lib/invokeCommand';
import { TASK_HOST_COPY } from './TASK_HOST_COPY';
import type { TaskHostId } from './trackerCreateTypes';

type Params = {
  readonly failure: Pick<CommandError, 'kind' | 'message'>;
  readonly hostId: TaskHostId;
  readonly placeName: string;
};

export const taskRefusalTextOf = ({ failure, hostId, placeName }: Params): string => {
  const { label } = TASK_HOST_COPY[hostId];
  switch (failure.kind) {
    case 'busy':
      return 'This task is already being created.';
    case 'denied':
      return `You can't create a task in ${placeName}.`;
    case 'rate_limited':
      return `${label} asks to wait a moment. Nothing was created.`;
    case 'unreachable':
      return `${label} doesn't answer. Nothing was created.`;
    case 'refused':
      return `${label} refused this: ${failure.message}`;
    default:
      return 'Nothing was created. Try again.';
  }
};
