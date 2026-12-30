import { isRecord } from '@goodboy/types/helpers';
import { toCommandError } from '../../shared/lib/invokeCommand';
import { createTaskOnHost } from './hosts/createTaskOnHost';
import { rememberContainer } from './remembered/rememberContainer';
import { taskRefusalTextOf } from './taskRefusalTextOf';
import type { CreatedTask, TaskHost, TaskPlace, TaskSource } from './trackerCreateTypes';

type Params = {
  readonly source: TaskSource;
  readonly host: TaskHost;
  readonly place: TaskPlace;
  readonly typeId: string | null;
  readonly title: string;
  readonly body: string;
  readonly personId: string | null;
  readonly requestId: string;
  readonly known: ReadonlyArray<CreatedTask>;
};

export type CreateTaskResult =
  | { readonly kind: 'made'; readonly task: CreatedTask }
  | { readonly kind: 'there'; readonly task: CreatedTask }
  | { readonly kind: 'key'; readonly isReadOnly: boolean }
  | { readonly kind: 'unsure' }
  | { readonly kind: 'refused'; readonly message: string };

type CauseParams = {
  readonly cause: unknown;
};

const KEY_KINDS: ReadonlySet<string> = new Set(['read_only', 'bad_key']);

const taskIn = ({ cause }: CauseParams): CreatedTask | null => {
  if (!isRecord(cause)) {
    return null;
  }
  const { key, url, isPersonLost } = cause;
  return typeof key === 'string' && typeof url === 'string'
    ? { key, url, isPersonLost: isPersonLost === true }
    : null;
};

export const createTask = async ({
  source,
  host,
  place,
  typeId,
  title,
  body,
  personId,
  requestId,
  known,
}: Params): Promise<CreateTaskResult> => {
  try {
    const task = await createTaskOnHost({
      hostId: host.id,
      workspaceId: source.workspaceId,
      projectId: host.projectId,
      draft: {
        container: place.id,
        typeId,
        title: title.trim(),
        body,
        assigneeId: personId,
        requestId,
        source: source.permalink,
        knownUrls: known.map(({ url }) => url),
      },
    });
    rememberContainer({ source, container: { hostId: host.id, placeId: place.id } });
    return { kind: 'made', task };
  } catch (error: unknown) {
    const failure = toCommandError(error);
    const there = failure.kind === 'already_made' ? taskIn({ cause: failure.cause }) : null;
    if (there !== null) {
      return { kind: 'there', task: there };
    }
    if (failure.kind === 'unconfirmed') {
      return { kind: 'unsure' };
    }
    if (KEY_KINDS.has(failure.kind)) {
      return { kind: 'key', isReadOnly: failure.kind === 'read_only' };
    }
    return {
      kind: 'refused',
      message: taskRefusalTextOf({ failure, hostId: host.id, placeName: place.name }),
    };
  }
};
