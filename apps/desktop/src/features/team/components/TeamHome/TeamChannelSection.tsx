import type { WorkspaceId } from '@goodboy/types';
import { Button, ICON_SIZE } from '@goodboy/ui';
import { Hash } from '@goodboy/ui/icons';
import { usePressed } from '../../../../shared/hooks/usePressed';
import { formatClock } from '../../../../shared/utils/time/formatClock';
import type { TeamChannelRows } from '../../rows/teamChannelsOf';
import { teamReader } from '../../teamReader';
import { TEAM_ROWS_SHOWN } from '../../view/TEAM_ROWS_SHOWN';
import type { TeamGroupKey, TeamOpen } from '../../view/teamGroupTypes';
import { teamRowKeyOf } from '../../view/teamRowKeyOf';
import type { TeamWords } from '../../view/teamWordsTypes';
import { TeamChannelRow } from './TeamChannelRow';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly entry: TeamChannelRows;
  readonly words: TeamWords;
  readonly now: number;
  readonly cursor: string | null;
  readonly onOpen: TeamOpen;
};

export const TeamChannelSection = ({ workspaceId, entry, words, now, cursor, onOpen }: Props) => {
  const { channel, rows, forYouCount } = entry;
  const { pressedKey, press } = usePressed();
  const group: TeamGroupKey = `channel:${channel.channelId}`;
  const newCount = rows.filter((row) => row.isNew).length;
  const facts = [
    ...(newCount > 0 ? [`${newCount} new`] : []),
    ...(forYouCount > 0 ? [`${forYouCount} in For you`] : []),
  ].join(', ');
  const more = rows[TEAM_ROWS_SHOWN];
  const retry = async (): Promise<void> => {
    await teamReader
      .watch({ workspaceId })
      .catch((error: unknown) => console.warn('reading Slack again failed', error));
  };
  return (
    <div
      role="group"
      aria-label={`#${channel.name}`}
      data-team-channel={channel.channelId}
      className="flex min-w-0 flex-col gap-1"
    >
      <div className="flex h-7 min-w-0 items-center gap-tight">
        <Hash size={ICON_SIZE.control} aria-hidden className="shrink-0 text-faint-foreground" />
        <h3 className="min-w-0 truncate text-ui text-foreground">{channel.name}</h3>
        {facts === '' ? null : (
          <span className="shrink-0 text-meta tabular-nums text-faint-foreground @max-[320px]:hidden">
            {facts}
          </span>
        )}
      </div>
      {channel.failure === null ? null : (
        <div role="status" className="flex min-w-0 items-center gap-tight px-2">
          <span className="min-w-0 truncate text-meta text-warning">
            {channel.readAt === null
              ? 'Not read yet'
              : `Not updated since ${formatClock({ at: channel.readAt })}`}
          </span>
          <Button
            variant="quiet"
            size="xs"
            isBusy={pressedKey === 'retry'}
            busyLabel="Retrying"
            onClick={() => void press({ key: 'retry', task: retry })}
          >
            Retry
          </Button>
        </div>
      )}
      {rows.length === 0 ? null : (
        <ul className="flex min-w-0 flex-col">
          {rows.slice(0, TEAM_ROWS_SHOWN).map((row) => {
            const key = teamRowKeyOf(row);
            return (
              <TeamChannelRow
                key={key}
                row={row}
                words={words}
                now={now}
                isCursor={key === cursor}
                onOpen={onOpen}
              />
            );
          })}
        </ul>
      )}
      {more === undefined ? null : (
        <div className="flex px-2">
          <Button
            variant="quiet"
            size="xs"
            isFlush
            aria-label={`${rows.length - TEAM_ROWS_SHOWN} more in #${channel.name}`}
            onClick={() => onOpen({ row: more, group })}
          >
            {`${rows.length - TEAM_ROWS_SHOWN} more`}
          </Button>
        </div>
      )}
    </div>
  );
};
