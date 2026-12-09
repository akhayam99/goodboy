import type { ImpactSession } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import { ArrowUpRight } from '@goodboy/ui/icons';
import {
  cn,
  EmptyState,
  ICON_SIZE,
  InlineMarkdown,
  STRIPED_LIST,
  STRIPED_MIN_ROWS,
} from '@goodboy/ui';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../../shared/components/conceptIcons';
import { DeletedSessionTag } from '../../../../shared/components/DeletedSessionTag';

type Props = {
  readonly sessions: ReadonlyArray<ImpactSession>;
  readonly valueLabel: string;
  readonly formatValue: (value: number) => string;
  readonly onOpenSession: (sessionId: SessionId) => void;
};

const ROW = 'flex items-center gap-default rounded-sm px-2 py-2 text-left text-meta';

export const SessionRows = ({ sessions, valueLabel, formatValue, onOpenSession }: Props) => {
  if (sessions.length === 0) {
    return (
      <EmptyState
        size="section"
        icon={CONCEPT_ICONS.impact}
        tone={CONCEPT_TONE.impact}
        title="No sessions in this window"
      />
    );
  }
  return (
    <div
      className={cn('flex flex-col', sessions.length >= STRIPED_MIN_ROWS ? STRIPED_LIST : 'gap-1')}
    >
      {sessions.map((session) => {
        const goal = (
          <InlineMarkdown text={session.goal} className="min-w-0 flex-1 truncate text-foreground" />
        );
        const value = (
          <span className="shrink-0 tabular-nums text-muted-foreground">
            {formatValue(session.value)} {valueLabel}
          </span>
        );
        if (session.isDeleted) {
          return (
            <div key={session.sessionId} className={ROW}>
              {goal}
              <DeletedSessionTag />
              {value}
              <ArrowUpRight size={ICON_SIZE.row} aria-hidden className="invisible shrink-0" />
            </div>
          );
        }
        return (
          <button
            key={session.sessionId}
            type="button"
            onClick={() => onOpenSession(session.sessionId)}
            className={cn(ROW, 'transition-colors hover:bg-hover')}
          >
            {goal}
            {value}
            <ArrowUpRight
              size={ICON_SIZE.row}
              aria-hidden
              className="shrink-0 text-muted-foreground"
            />
          </button>
        );
      })}
    </div>
  );
};
