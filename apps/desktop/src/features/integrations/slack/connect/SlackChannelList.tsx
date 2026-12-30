import {
  Button,
  Checkbox,
  EmptyLine,
  ICON_SIZE,
  Notice,
  ScrollFade,
  SearchField,
  SkeletonRow,
} from '@goodboy/ui';
import { Lock } from '@goodboy/ui/icons';
import { useState } from 'react';
import { countNoun } from '../../../../shared/utils/countNoun';
import type { SlackChannel } from '../client';
import type { SuggestedChannels } from './suggestedChannelsOf';
import type { SlackChannelRef } from './slackChannelRef';

type ToggleParams = {
  readonly channel: SlackChannelRef;
  readonly isOn: boolean;
};

type Props = {
  readonly channels: ReadonlyArray<SlackChannel>;
  readonly followedIds: ReadonlySet<string>;
  readonly suggested: SuggestedChannels;
  readonly isLoading: boolean;
  readonly hasFailed: boolean;
  readonly onRetry: () => void;
  readonly onToggle: (params: ToggleParams) => void;
};

const SHOWN = 100;
const SEARCH_FROM = 9;

export const SlackChannelList = ({
  channels,
  followedIds,
  suggested,
  isLoading,
  hasFailed,
  onRetry,
  onToggle,
}: Props) => {
  const [search, setSearch] = useState('');
  if (channels.length === 0 && hasFailed) {
    return (
      <Notice
        tone="warning"
        placement="inline"
        role="status"
        title="Slack didn't give your channels"
        actions={
          <Button size="sm" variant="secondary" isBusy={isLoading} onClick={onRetry}>
            Retry
          </Button>
        }
      />
    );
  }
  if (channels.length === 0) {
    return isLoading ? (
      <SkeletonRow label="Loading channels" />
    ) : (
      <EmptyLine>You have joined no channel in Slack yet.</EmptyLine>
    );
  }
  const sought = search.trim().toLowerCase().replace(/^#/, '');
  const found = channels.filter(({ name }) => name.toLowerCase().includes(sought));
  const hidden = found.length - SHOWN;
  return (
    <div className="flex min-w-0 flex-col gap-tight">
      {channels.length < SEARCH_FROM ? null : (
        <SearchField
          ariaLabel="Search channels"
          placeholder={`Search ${channels.length} channels`}
          value={search}
          onChange={setSearch}
        />
      )}
      <ScrollFade className="max-h-80 min-w-0" isPageScroller={false}>
        <ul aria-label="Channels" className="flex min-w-0 flex-col">
          {found.slice(0, SHOWN).map((channel) => {
            const { id, name, kind, memberCount } = channel;
            const why =
              suggested.get(id) ??
              (memberCount === null
                ? null
                : countNoun({ count: memberCount, one: 'member', many: 'members' }));
            return (
              <li key={id} className="flex min-w-0">
                <Checkbox
                  className="min-w-0"
                  checked={followedIds.has(id)}
                  label={
                    <span className="flex min-w-0 items-center gap-tight">
                      <span className="min-w-0 truncate text-ui">#{name}</span>
                      {kind === 'private' ? (
                        <Lock
                          size={ICON_SIZE.row}
                          aria-label="Private"
                          className="shrink-0 text-faint-foreground"
                        />
                      ) : null}
                      {why === null ? null : (
                        <span className="shrink-0 text-meta text-faint-foreground">{why}</span>
                      )}
                    </span>
                  }
                  onChange={(isOn) => onToggle({ channel: { id, name }, isOn })}
                />
              </li>
            );
          })}
        </ul>
      </ScrollFade>
      {found.length === 0 ? <EmptyLine>No channel with this name.</EmptyLine> : null}
      {hidden > 0 ? (
        <p className="text-meta text-faint-foreground">
          {`${hidden} more. Search to find one by name.`}
        </p>
      ) : null}
    </div>
  );
};
