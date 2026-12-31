import { Chip, InteractiveRow, StatusDot, cn } from '@goodboy/ui';
import { memo } from 'react';
import { countNoun } from '../../../../shared/utils/countNoun';
import type { TeamRow } from '../../rows/teamRowTypes';
import { teamCallOf } from '../../view/teamCallOf';
import { teamFaceOf } from '../../view/teamFaceOf';
import type { TeamGroupKey, TeamOpen } from '../../view/teamGroupTypes';
import { teamLineOf } from '../../view/teamLineOf';
import { teamRowKeyOf } from '../../view/teamRowKeyOf';
import { teamShownTsOf } from '../../view/teamShownTsOf';
import { teamSpotOf } from '../../view/teamSpotOf';
import { teamWhenOf } from '../../view/teamWhenOf';
import type { TeamWords } from '../../view/teamWordsTypes';
import { TeamAvatar } from '../TeamAvatar';
import { TeamRowMark } from '../TeamRowMark';

type Props = {
  readonly row: TeamRow;
  readonly group: TeamGroupKey;
  readonly words: TeamWords;
  readonly now: number;
  readonly isCursor: boolean;
  readonly onOpen: TeamOpen;
};

export const TeamChannelRow = memo(({ row, group, words, now, isCursor, onOpen }: Props) => {
  const isTalk = group === 'talks';
  const [talkerId = null] = words.channelWith.get(row.channelId)?.userIds ?? [];
  const face = teamFaceOf({
    person: isTalk ? { userId: talkerId, robotName: null, isRobot: false } : row.person,
    words,
  });
  const said = teamLineOf({ text: row.title, fileNames: row.titleFiles, words });
  const line = isTalk && row.isTitleMine ? `You: ${said}` : said;
  const name = isTalk ? teamSpotOf({ channelId: row.channelId, words }).name : face.name;
  const call = teamCallOf({ line });
  return (
    <li data-team-row={teamRowKeyOf(row)} className="flex min-w-0 scroll-my-8 flex-col">
      <InteractiveRow
        label={`Open ${name}: ${line}`}
        isSelected={isCursor}
        onOpen={() => onOpen({ row, group })}
        className="flex h-9 min-w-0 items-center gap-tight px-default @max-[560px]:h-14"
      >
        {row.isNew ? (
          <span className="absolute inset-y-0 left-1 flex items-center">
            <StatusDot tone="unread" size="sm" ariaLabel="New" />
          </span>
        ) : null}
        <span className="flex shrink-0 @max-[320px]:hidden">
          <TeamAvatar face={face} size="md" />
        </span>
        <span className="flex min-w-0 flex-1 items-center gap-tight @max-[560px]:flex-col @max-[560px]:items-stretch @max-[560px]:gap-0">
          <span className="w-32 shrink-0 truncate text-ui text-foreground @max-[560px]:w-full">
            {name}
          </span>
          <span className="flex min-w-0 flex-1 items-center gap-tight overflow-hidden @max-[560px]:flex-none">
            {call === null ? null : <Chip tone="neutral" label={call.name} />}
            <span
              className={cn(
                'min-w-0 flex-1 truncate text-ui',
                row.isNew ? 'text-foreground' : 'text-muted-foreground',
              )}
            >
              {call === null ? line : call.rest}
            </span>
          </span>
        </span>
        <span className="shrink-0 text-meta tabular-nums text-faint-foreground @max-[560px]:hidden">
          {row.repliesCount === 0
            ? ''
            : countNoun({ count: row.repliesCount, one: 'reply', many: 'replies' })}
        </span>
        <span className="flex min-w-20 shrink-0 items-center justify-end gap-tight @max-[320px]:min-w-0">
          <TeamRowMark row={row} />
          <span className="text-meta tabular-nums text-faint-foreground @max-[320px]:hidden">
            {teamWhenOf({ ts: teamShownTsOf({ row, group }), now })}
          </span>
        </span>
      </InteractiveRow>
    </li>
  );
});
TeamChannelRow.displayName = 'TeamChannelRow';
