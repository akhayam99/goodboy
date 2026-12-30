import type { WorkspaceId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { ownFeedOf } from './ownFeedOf';
import { teamWayKeyOf } from './teamWayKeyOf';
import { teamWayOf } from './teamWayOf';

type Params = {
  readonly workspaceId: WorkspaceId;
};

type WayOfPerson = {
  readonly text: string;
  readonly isAsked: boolean;
  readonly isRead: boolean;
};

const NOT_READ: WayOfPerson = { text: '', isAsked: true, isRead: false };

export const wayOfPerson = async ({ workspaceId }: Params): Promise<WayOfPerson> => {
  const state = useAppStore.getState();
  const person = ownFeedOf({ state, workspaceId })?.person;
  if (person === undefined) {
    return NOT_READ;
  }
  try {
    const way = teamWayOf({ raw: await state.loadSetting(teamWayKeyOf({ person })) });
    return { text: way?.text ?? '', isAsked: way !== null, isRead: true };
  } catch (error: unknown) {
    console.warn(`reading how the person writes failed: ${formatError(error)}`);
    return NOT_READ;
  }
};
