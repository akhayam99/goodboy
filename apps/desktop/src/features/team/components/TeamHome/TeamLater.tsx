import { ZoneHead } from '../../../../shared/components/ZoneHead';
import type { TeamActions } from '../../hooks/useTeamActions';
import type { TeamRow } from '../../rows/teamRowTypes';
import type { TeamOpen } from '../../view/teamGroupTypes';
import { teamRowKeyOf } from '../../view/teamRowKeyOf';
import type { TeamWords } from '../../view/teamWordsTypes';
import { TeamYouRow } from './TeamYouRow';

type Props = {
  readonly rows: ReadonlyArray<TeamRow>;
  readonly words: TeamWords;
  readonly now: number;
  readonly cursor: string | null;
  readonly actions: TeamActions;
  readonly onOpen: TeamOpen;
};

export const TeamLater = ({ rows, words, now, cursor, actions, onOpen }: Props) => (
  <section aria-label="Later" className="flex min-w-0 flex-col gap-tight">
    <ZoneHead title="Later" count={rows.length} />
    <ul className="flex min-w-0 flex-col px-tight">
      {rows.map((row) => {
        const key = teamRowKeyOf(row);
        return (
          <TeamYouRow
            key={key}
            row={row}
            group="later"
            words={words}
            now={now}
            isCursor={key === cursor}
            actions={actions}
            onOpen={onOpen}
          />
        );
      })}
    </ul>
  </section>
);
