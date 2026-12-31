import { Button } from '@goodboy/ui';
import { ZoneHead } from '../../../../shared/components/ZoneHead';
import type { TeamRow } from '../../rows/teamRowTypes';
import type { TeamReach } from '../../rows/teamSnapshot';
import { TEAM_ROWS_SHOWN } from '../../view/TEAM_ROWS_SHOWN';
import type { TeamOpen } from '../../view/teamGroupTypes';
import { teamRowKeyOf } from '../../view/teamRowKeyOf';
import type { TeamWords } from '../../view/teamWordsTypes';
import { TeamChannelRow } from './TeamChannelRow';

type Props = {
  readonly rows: ReadonlyArray<TeamRow>;
  readonly read: TeamReach['talksRead'];
  readonly words: TeamWords;
  readonly now: number;
  readonly cursor: string | null;
  readonly onOpen: TeamOpen;
};

export const TeamTalks = ({ rows, read, words, now, cursor, onOpen }: Props) => {
  const more = rows[TEAM_ROWS_SHOWN];
  return (
    <section aria-label="Direct messages" className="flex min-w-0 flex-col gap-tight">
      <ZoneHead title="Direct messages" count={null} />
      {rows.length === 0 ? null : (
        <ul className="flex min-w-0 flex-col">
          {rows.slice(0, TEAM_ROWS_SHOWN).map((row) => {
            const key = teamRowKeyOf(row);
            return (
              <TeamChannelRow
                key={key}
                row={row}
                group="talks"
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
        <div className="flex px-default">
          <Button
            variant="quiet"
            size="xs"
            isFlush
            aria-label={`${rows.length - TEAM_ROWS_SHOWN} more direct messages`}
            onClick={() => onOpen({ row: more, group: 'talks' })}
          >
            {`${rows.length - TEAM_ROWS_SHOWN} more`}
          </Button>
        </div>
      )}
      {read.done < read.total ? (
        <p role="status" className="px-default text-meta tabular-nums text-faint-foreground">
          {`Reading ${read.done} of ${read.total}`}
        </p>
      ) : null}
    </section>
  );
};
