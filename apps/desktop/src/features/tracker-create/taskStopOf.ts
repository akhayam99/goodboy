import { TASK_TITLE_MAX } from './TASK_TITLE_MAX';
import type { JiraTaskKind } from './trackerCreateTypes';

type Params = {
  readonly title: string;
  readonly isWriting: boolean;
  readonly hasPlace: boolean;
  readonly isKindWaited: boolean;
  readonly kind: JiraTaskKind | null;
  readonly personId: string | null;
};

export type TaskStop =
  'writing' | 'no-title' | 'long-title' | 'no-place' | 'no-kind' | 'needs' | 'no-person';

export const taskStopOf = ({
  title,
  isWriting,
  hasPlace,
  isKindWaited,
  kind,
  personId,
}: Params): TaskStop | null => {
  if (kind !== null && kind.needs.length > 0) {
    return 'needs';
  }
  if ([...title.trim()].length > TASK_TITLE_MAX) {
    return 'long-title';
  }
  if (!hasPlace) {
    return 'no-place';
  }
  if (isWriting) {
    return 'writing';
  }
  if (title.trim() === '') {
    return 'no-title';
  }
  if (isKindWaited && kind === null) {
    return 'no-kind';
  }
  if (kind !== null && kind.isPersonNeeded && personId === null) {
    return 'no-person';
  }
  return null;
};
