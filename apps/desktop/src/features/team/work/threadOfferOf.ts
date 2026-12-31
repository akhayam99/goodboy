import type { ProviderId, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { INBOX_SOURCE_NAME } from '../../inbox/inboxSourceName';
import { INBOX_PROVIDERS } from '../../inbox/types';
import { connectedToolsOf } from '../../integrations/connectedToolsOf';
import { mailCheckProjectsOf } from '../../mail/work/mailCheckProjectsOf';
import { mailFactLineOf } from '../../mail/work/mailFactLineOf';
import { openChannelsOf } from '../look/openChannelsOf';
import type { LookOffer } from './threadLookTypes';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly channelId: string;
  readonly isClosed: boolean;
  readonly meetingReaders: ReadonlyArray<ProviderId>;
};

const MAX_NAME = 80;

export const threadOfferOf = ({
  workspaceId,
  channelId,
  isClosed,
  meetingReaders,
}: Params): LookOffer => {
  const state = useAppStore.getState();
  const channels = openChannelsOf({ state, workspaceId });
  const here = isClosed ? undefined : channels.find((channel) => channel.channelId === channelId);
  const held = state.trackerSources[workspaceId] ?? {};
  const connected = connectedToolsOf({
    integrations: state.workspaceIntegrations[workspaceId] ?? [],
    githubStatuses: [state.githubWorkspaceStatus[workspaceId], state.githubStatus],
  });
  return {
    channelName: here === undefined ? null : mailFactLineOf({ text: here.name, max: MAX_NAME }),
    hasThreads: channels.some((channel) => channel.channelId !== channelId),
    trackers: INBOX_PROVIDERS.filter(
      (provider) => held[provider] !== undefined || (!isClosed && connected[provider]),
    ).map((provider) => INBOX_SOURCE_NAME[provider]),
    hasMeetings: meetingReaders.length > 0,
    projects: mailCheckProjectsOf({ workspaceId }),
  };
};
