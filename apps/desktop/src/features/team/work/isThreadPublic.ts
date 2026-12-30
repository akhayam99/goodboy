import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { isSamePerson } from '../look/isSamePerson';
import { teamReader } from '../teamReader';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly channelId: string;
};

export const isThreadPublic = async ({ workspaceId, channelId }: Params): Promise<boolean> => {
  try {
    const answer = await teamReader.publicChannels({ workspaceId, channelIds: [channelId] });
    const person = useAppStore.getState().teamFeeds[workspaceId]?.person;
    return (
      isSamePerson({ one: person, other: answer }) && answer?.publicIds.includes(channelId) === true
    );
  } catch {
    return false;
  }
};
