import { Button, ICON_SIZE, cn } from '@goodboy/ui';
import { ChevronRight, Hash } from '@goodboy/ui/icons';
import { useState } from 'react';
import { countNoun } from '../../../../shared/utils/countNoun';
import type { TeamChannelRows } from '../../rows/teamChannelsOf';
import type { TeamOpen } from '../../view/teamGroupTypes';

type Props = {
  readonly quiet: ReadonlyArray<TeamChannelRows>;
  readonly onOpen: TeamOpen;
};

export const TeamQuietChannels = ({ quiet, onOpen }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex">
        <Button variant="quiet" isFlush aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
          <ChevronRight size={ICON_SIZE.mark} aria-hidden className={cn(isOpen && 'rotate-90')} />
          {countNoun({ count: quiet.length, one: 'quiet channel', many: 'quiet channels' })}
        </Button>
      </div>
      {isOpen ? (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(12rem,1fr))] gap-1">
          {quiet.map(({ channel, rows: [newest] }) => (
            <li key={channel.channelId} className="flex min-w-0">
              <Button
                variant="ghost"
                size="sm"
                className="min-w-0"
                disabled={newest === undefined}
                onClick={() => {
                  if (newest !== undefined) {
                    onOpen({ row: newest, group: `channel:${channel.channelId}` });
                  }
                }}
              >
                <Hash size={ICON_SIZE.row} aria-hidden className="shrink-0" />
                <span className="truncate">{channel.name}</span>
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
};
