import type { SlackIntegrationBinding, WorkspaceId } from '@goodboy/types';
import { SlackChannelList } from '../connect/SlackChannelList';
import { SlackToldSwitch } from '../connect/SlackToldSwitch';
import { useSlackChannelChoice } from '../hooks/useSlackChannelChoice';
import { SlackSaveError } from './SlackSaveError';
import { useSlackConfigSave } from './useSlackConfigSave';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly slack: SlackIntegrationBinding;
};

export const SlackChannels = ({ workspaceId, slack: { config } }: Props) => {
  const { channels, suggested, isLoading, hasFailed, refresh } = useSlackChannelChoice({
    workspaceId,
    followed: config.followedChannels,
  });
  const slackSave = useSlackConfigSave({ workspaceId });

  return (
    <div className="flex min-w-0 flex-col gap-default">
      <SlackToldSwitch
        isOn={config.isToldWhenNamed === true}
        onChange={(isToldWhenNamed) =>
          slackSave.save({ update: ({ config: latest }) => ({ ...latest, isToldWhenNamed }) })
        }
      />
      <SlackChannelList
        channels={channels}
        followedIds={new Set(config.followedChannels.map(({ id }) => id))}
        suggested={suggested}
        isLoading={isLoading}
        hasFailed={hasFailed}
        onRetry={refresh}
        onToggle={({ channel, isOn }) =>
          slackSave.save({
            update: ({ config: latest }) => {
              const others = latest.followedChannels.filter(({ id }) => id !== channel.id);
              return {
                ...latest,
                followedChannels: isOn ? [...others, channel] : others,
                hasSelectedChannels: true,
              };
            },
          })
        }
      />
      <SlackSaveError save={slackSave} />
    </div>
  );
};
