import { EmptyState, ICON_SIZE, SkeletonRows } from '@goodboy/ui';
import { CircleCheck } from '@goodboy/ui/icons';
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
  readonly isOver: boolean;
  readonly isSearching: boolean;
  readonly cursor: string | null;
  readonly actions: TeamActions;
  readonly onOpen: TeamOpen;
};

export const TeamForYou = ({
  rows,
  words,
  now,
  isOver,
  isSearching,
  cursor,
  actions,
  onOpen,
}: Props) => (
  <section aria-label="For you" className="flex min-w-0 flex-col gap-tight">
    <ZoneHead title="For you" count={isOver ? rows.length : null} />
    <div className="flex min-w-0 flex-col rounded-lg bg-subtle p-tight">
      {rows.length === 0 && !isOver ? (
        <SkeletonRows label="Reading your channels" count={3} />
      ) : null}
      {rows.length === 0 && isOver ? (
        <EmptyState
          size="page"
          illustration={<CircleCheck size={ICON_SIZE.hero} aria-hidden className="text-success" />}
          title={
            isSearching ? 'Nothing here matches.' : 'No open mentions or answers in recent threads.'
          }
          className="h-36 items-center justify-center text-center"
        />
      ) : null}
      {rows.length === 0 ? null : (
        <ul className="flex min-w-0 flex-col">
          {rows.map((row) => {
            const key = teamRowKeyOf(row);
            return (
              <TeamYouRow
                key={key}
                row={row}
                group="forYou"
                words={words}
                now={now}
                isCursor={key === cursor}
                actions={actions}
                onOpen={onOpen}
              />
            );
          })}
        </ul>
      )}
    </div>
  </section>
);
