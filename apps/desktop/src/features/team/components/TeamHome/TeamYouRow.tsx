import { Button, Chip, ICON_SIZE, IconButton, InteractiveRow, StatusDot, cn } from '@goodboy/ui';
import { Check, Clock } from '@goodboy/ui/icons';
import { memo } from 'react';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import { usePressed } from '../../../../shared/hooks/usePressed';
import { formatSpan } from '../../../../shared/utils/time/formatSpan';
import type { TeamActions } from '../../hooks/useTeamActions';
import type { TeamRow } from '../../rows/teamRowTypes';
import { teamFaceOf } from '../../view/teamFaceOf';
import type { TeamOpen } from '../../view/teamGroupTypes';
import { teamLineOf } from '../../view/teamLineOf';
import { teamRowKeyOf } from '../../view/teamRowKeyOf';
import { teamSpotOf } from '../../view/teamSpotOf';
import { teamUntilOf } from '../../view/teamUntilOf';
import type { TeamWords } from '../../view/teamWordsTypes';
import { TEAM_WHY_WORDS } from '../../view/TEAM_WHY_WORDS';
import { TeamAvatar } from '../TeamAvatar';

type Props = {
  readonly row: TeamRow;
  readonly group: 'forYou' | 'later';
  readonly words: TeamWords;
  readonly now: number;
  readonly isCursor: boolean;
  readonly actions: TeamActions;
  readonly onOpen: TeamOpen;
};

export const TeamYouRow = memo(({ row, group, words, now, isCursor, actions, onOpen }: Props) => {
  const { pressedKey, press } = usePressed();
  const face = teamFaceOf({ person: row.person, words });
  const spot = teamSpotOf({ channelId: row.channelId, words });
  const channel = spot.kind === 'direct' ? 'Direct message' : spot.label;
  const line = teamLineOf({
    text: row.reasonText ?? row.title,
    fileNames: row.reasonText === null ? row.titleFiles : [],
    words,
  });
  const why = row.why === null ? null : TEAM_WHY_WORDS[row.why];
  const until = row.until === null ? null : teamUntilOf({ until: row.until, now });
  const label = [
    spot.kind === 'direct' ? `Open ${face.name}` : `Open ${face.name} in ${channel}`,
    ...(why === null ? [] : [why]),
    ...(until === null ? [] : [until]),
    line,
  ].join(', ');
  return (
    <li data-team-row={teamRowKeyOf(row)} className="flex min-w-0 flex-col">
      <InteractiveRow
        label={label}
        isSelected={isCursor}
        onOpen={() => onOpen({ row, group })}
        className="flex h-17 min-w-0 items-center gap-default px-default"
      >
        {row.isNew ? (
          <span className="absolute inset-y-0 left-1 flex items-center">
            <StatusDot tone="unread" size="sm" ariaLabel="New" />
          </span>
        ) : null}
        <span className="flex shrink-0 @max-[320px]:hidden">
          <TeamAvatar face={face} size="2xl" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex min-w-0 items-center gap-tight overflow-hidden">
            <span
              className={cn(
                'min-w-0 truncate text-foreground',
                row.isNew ? 'text-heading' : 'text-prose',
              )}
            >
              {face.name}
            </span>
            <span className="min-w-0 shrink-[2] truncate text-ui text-muted-foreground @max-[560px]:hidden">
              {channel}
            </span>
            <span className="flex shrink-0 items-center gap-tight @max-[320px]:hidden">
              {why === null ? null : <Chip tone="info" label={why} />}
              {until === null ? null : (
                <Chip
                  tone="warning"
                  label={until}
                  icon={<Clock size={ICON_SIZE.mark} aria-hidden />}
                />
              )}
              {row.isFound ? (
                <Button
                  variant="secondary"
                  size="xs"
                  aria-label={`Follow ${channel}`}
                  isBusy={pressedKey === 'follow'}
                  busyLabel="Following"
                  onClick={() => void press({ key: 'follow', task: () => actions.follow({ row }) })}
                >
                  Follow
                </Button>
              ) : null}
            </span>
          </span>
          <span className="truncate text-ui text-muted-foreground">{line}</span>
        </span>
        <span className="flex shrink-0 items-center gap-default @max-[320px]:hidden">
          <span className="w-8 text-right text-meta tabular-nums text-muted-foreground">
            {formatSpan({ from: Number(row.reasonTs ?? row.lastTs) * 1000, to: now })}
          </span>
          <span className="flex items-center gap-0.5 @max-[560px]:hidden">
            {group === 'later' ? null : (
              <IconButton
                icon={Clock}
                label="Later"
                shortcut={shortcutGlyphs('list.later')}
                busy={pressedKey === 'later'}
                onClick={() => void press({ key: 'later', task: () => actions.later({ row }) })}
              />
            )}
            <IconButton
              icon={Check}
              label="Done"
              shortcut={shortcutGlyphs('list.dismiss')}
              busy={pressedKey === 'done'}
              onClick={() => void press({ key: 'done', task: () => actions.done({ row }) })}
            />
          </span>
        </span>
      </InteractiveRow>
    </li>
  );
});
TeamYouRow.displayName = 'TeamYouRow';
