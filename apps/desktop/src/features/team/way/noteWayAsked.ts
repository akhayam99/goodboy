import type { WorkspaceId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { ownFeedOf } from './ownFeedOf';
import { teamWayKeyOf } from './teamWayKeyOf';
import { teamWayValueOf } from './teamWayValueOf';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export const noteWayAsked = async ({ workspaceId }: Params): Promise<void> => {
  const state = useAppStore.getState();
  const person = ownFeedOf({ state, workspaceId })?.person;
  if (person === undefined) {
    return;
  }
  const value = teamWayValueOf({ text: '' });
  try {
    await state.swapSetting({ key: teamWayKeyOf({ person }), expected: null, value });
  } catch (error: unknown) {
    console.warn(`noting that Write like me was offered failed: ${formatError(error)}`);
  }
};
