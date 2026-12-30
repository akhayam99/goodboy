import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { OPEN_FAILED } from '../../../store/slices/notifications/errorRecovery';
import { knownRecordOf } from '../../inbox/knownRecordOf';
import { openInboxStudio } from '../../inbox/openInboxStudio';
import { openLinkOrThrow } from '../../open/openLinkOrThrow';
import { openStudioTarget } from '../../workspace/studioTarget/openStudioTarget';
import type { LookPlace } from './threadLookTypes';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly place: LookPlace;
  readonly label: string;
};

type PlaceParams = Omit<Params, 'label'>;

const GONE = "It isn't in this workspace anymore.";

const openPlace = async ({ workspaceId, place }: PlaceParams): Promise<void> => {
  const state = useAppStore.getState();
  switch (place.kind) {
    case 'thread': {
      const { channelId, threadTs } = place;
      return openStudioTarget({
        get: useAppStore.getState,
        target: { workspaceId, studio: { kind: 'team', thread: { channelId, threadTs } } },
      });
    }
    case 'task': {
      const { recordKey, url } = place;
      if (knownRecordOf({ state, workspaceId, recordKey }) !== null) {
        openInboxStudio({
          focus: { provider: null, kind: null, recordKey, sessionId: null },
          workspaceId,
        });
        return;
      }
      if (url === '') {
        throw new Error(GONE);
      }
      return openLinkOrThrow({ url, sessionId: null });
    }
    case 'meeting':
      return state.viewMeeting({ meetingId: place.meetingId });
    default: {
      const exhaustive: never = place;
      return exhaustive;
    }
  }
};

export const openLookPlace = async ({ workspaceId, place, label }: Params): Promise<void> => {
  try {
    await openPlace({ workspaceId, place });
  } catch (error) {
    await useAppStore.getState().reportError({
      title: `Couldn't open ${label}`,
      error,
      recovery: OPEN_FAILED,
      workspaceId,
    });
  }
};
