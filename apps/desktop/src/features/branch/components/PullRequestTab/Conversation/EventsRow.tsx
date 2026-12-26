import { Fragment } from 'react';
import { ActivityMeta, SelectableRow, type ActivityMetaColumn } from '@goodboy/ui';
import type { PullRequestNouns, WorkspaceId } from '@goodboy/types';
import { ActivityBotNotes } from '../../../../../shared/components/PullRequestActivity/ActivityBotNotes';
import { ActivityLeadMark } from '../../../../../shared/components/PullRequestActivity/ActivityLeadMark';
import type { ActivityItem } from '../../../../../shared/components/PullRequestActivity/activityItem';
import { activityRowOf } from '../../../../../shared/components/PullRequestActivity/activityRowOf';
import { formatAge } from '../../../../../shared/utils/time/formatAge';
import { RenderedBody } from '../RenderedBody';

type Props = {
  readonly events: ReadonlyArray<ActivityItem>;
  readonly at: string;
  readonly now: number;
  readonly nouns: PullRequestNouns;
  readonly baseBranch: string;
  readonly workspaceId: WorkspaceId | null;
  readonly onOpenComments: () => void;
  readonly onOpenChecks: () => void;
};

const TIME_COLUMN: ReadonlyArray<ActivityMetaColumn> = ['time'];

const ROW = 'grid min-w-0 grid-cols-[1.5rem_minmax(0,1fr)_auto] items-start gap-tight';

export const EventsRow = ({
  events,
  at,
  now,
  nouns,
  baseBranch,
  workspaceId,
  onOpenComments,
  onOpenChecks,
}: Props) => {
  const rows = events.map((item) => ({
    key: item.key,
    ...activityRowOf({ item, nouns, baseBranch, onOpenComments, onOpenChecks }),
  }));
  const [first] = rows;
  if (first === undefined) {
    return null;
  }
  const open = rows.flatMap((row) => (row.open === null ? [] : [row.open])).at(-1) ?? null;
  const age = formatAge({ from: at, now });
  const head = (
    <>
      <ActivityLeadMark lead={rows.at(-1)?.lead ?? first.lead} />
      <span className="min-w-0 py-0.5 text-ui text-muted-foreground">
        {rows.map((row, index) => (
          <Fragment key={row.key}>
            {index === 0 ? null : ' · '}
            {row.line}
          </Fragment>
        ))}
      </span>
      <span className="flex shrink-0 items-center gap-tight py-0.5">
        {open === null ? null : (
          <span className="text-meta text-faint-foreground">{open.label}</span>
        )}
        <ActivityMeta
          density="rail"
          columns={TIME_COLUMN}
          time={age === '' ? null : <time dateTime={at}>{age}</time>}
        />
      </span>
    </>
  );
  return (
    <div data-activity={events[0]?.kind} className="flex min-w-0 flex-col gap-tight">
      {open === null ? (
        <div className={ROW}>{head}</div>
      ) : (
        <SelectableRow selected={false} onClick={open.run} className={ROW}>
          {head}
        </SelectableRow>
      )}
      {rows.map((row) =>
        row.notes === undefined ? null : (
          <div key={row.key} className={ROW}>
            <span aria-hidden />
            <div className="col-span-2 min-w-0">
              <ActivityBotNotes notes={row.notes} />
            </div>
          </div>
        ),
      )}
      {rows.flatMap((row) =>
        row.comments.map((comment) => (
          <div key={row.key} className={ROW}>
            <span aria-hidden />
            <div className="col-span-2 min-w-0 rounded-lg border border-border-soft bg-background px-3 py-2">
              <RenderedBody text={comment.text} workspaceId={workspaceId} />
            </div>
          </div>
        )),
      )}
    </div>
  );
};
