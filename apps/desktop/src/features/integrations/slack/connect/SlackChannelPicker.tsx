import type { SlackIntegrationBinding, WorkspaceId } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { useState } from 'react';
import { countNoun } from '../../../../shared/utils/countNoun';
import { SlackSaveError } from '../SlackSettings/SlackSaveError';
import { useSlackConfigSave } from '../SlackSettings/useSlackConfigSave';
import { SlackChannelList } from './SlackChannelList';
import { SlackToldSwitch } from './SlackToldSwitch';
import { useSlackChannelChoice } from '../hooks/useSlackChannelChoice';
import type { SlackChannelRef } from './slackChannelRef';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly slack: SlackIntegrationBinding;
  readonly onPicked: () => void;
};

export const SlackChannelPicker = ({ workspaceId, slack, onPicked }: Props) => {
  const { config } = slack;
  const { channels, suggested, isLoading, hasFailed, refresh } = useSlackChannelChoice({
    workspaceId,
    followed: config.followedChannels,
  });
  const slackSave = useSlackConfigSave({ workspaceId });
  const [touched, setTouched] = useState<ReadonlyArray<SlackChannelRef> | null>(null);
  const [isTold, setIsTold] = useState(config.isToldWhenNamed ?? true);
  const offered =
    config.followedChannels.length > 0
      ? config.followedChannels
      : channels.filter(({ id }) => suggested.has(id)).map(({ id, name }) => ({ id, name }));
  const chosen = touched ?? offered;
  const hasNothingToFollow = channels.length === 0 && !isLoading && !hasFailed;
  const followLabel =
    chosen.length === 0
      ? 'Follow channels'
      : `Follow ${countNoun({ count: chosen.length, one: 'channel', many: 'channels' })}`;

  return (
    <div className="flex min-w-0 max-w-[var(--form)] flex-col gap-default">
      <SlackChannelList
        channels={channels}
        followedIds={new Set(chosen.map(({ id }) => id))}
        suggested={suggested}
        isLoading={isLoading}
        hasFailed={hasFailed}
        onRetry={refresh}
        onToggle={({ channel, isOn }) => {
          const others = chosen.filter(({ id }) => id !== channel.id);
          setTouched(isOn ? [...others, channel] : others);
        }}
      />
      <SlackToldSwitch isOn={isTold} onChange={setIsTold} />
      <SlackSaveError save={slackSave} />
      <div className="flex">
        <Button
          disabled={chosen.length === 0 && !hasNothingToFollow}
          isBusy={slackSave.isSaving}
          onClick={() =>
            slackSave.save({
              update: ({ config: latest }) => ({
                ...latest,
                followedChannels: chosen,
                hasSelectedChannels: true,
                isToldWhenNamed: isTold,
              }),
              onSaved: onPicked,
            })
          }
        >
          {hasNothingToFollow ? 'Continue without channels' : followLabel}
        </Button>
      </div>
    </div>
  );
};
