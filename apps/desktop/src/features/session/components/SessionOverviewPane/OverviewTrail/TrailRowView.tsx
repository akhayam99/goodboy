import { cn, SelectableRow, StatusDot, TruncatedText, tintClasses } from '@goodboy/ui';
import { brandId, type AgentId, type SessionId } from '@goodboy/types';
import { RelativeTime } from '../../../../../shared/components/RelativeTime';
import { ActivityRunMenu } from '../../../central/activity/ActivityRunMenu';
import { AgentWho } from '../AgentWho';
import { trailStateToneOf } from './trailStateToneOf';
import { workStateWordOf } from '../../../work/workStateWordOf';
import { TrailMarkView } from './TrailMarkView';
import { TrailResults } from './TrailResults';
import type { TrailItemRow } from './trailRowsOf';

type Props = {
  readonly sessionId: SessionId;
  readonly row: TrailItemRow;
  readonly isFirst: boolean;
  readonly isLast: boolean;
  readonly onOpen: (() => void) | undefined;
};

type WordParams = {
  readonly row: TrailItemRow;
};

const LINE = 'w-px flex-1';

const wordOfRow = ({ row }: WordParams) => {
  if (row.kind === 'run') {
    return { text: row.stateWord, tone: trailStateToneOf({ state: row.state }) };
  }
  return row.kind === 'request' && row.work.state !== 'done'
    ? workStateWordOf({ state: row.work.state })
    : null;
};

export const TrailRowView = ({ sessionId, row, isFirst, isLast, onOpen }: Props) => {
  const agentId = row.agentId === null ? null : brandId<AgentId>({ value: row.agentId });
  const word = wordOfRow({ row });
  return (
    <ActivityRunMenu sessionId={sessionId} agentId={row.agentId} runId={row.id}>
      {(menu) => (
        <SelectableRow
          selected={false}
          onClick={onOpen}
          {...(menu !== null && { menu })}
          dataAttributes={{ 'data-trail-row': row.kind }}
          className="relative -left-3 h-10 w-[calc(100%+24px)] min-w-0 shrink-0 items-center gap-default px-3"
        >
          <span aria-hidden className="flex w-6 shrink-0 flex-col items-center gap-1 self-stretch">
            <span className={cn(LINE, !isFirst && 'bg-border')} />
            <TrailMarkView sessionId={sessionId} row={row} />
            <span className={cn(LINE, !isLast && 'bg-border')} />
          </span>
          <span className="flex min-w-0 flex-1 items-baseline gap-tight">
            <TruncatedText
              className={cn('min-w-0 text-ui text-foreground', row.outcome !== null && 'max-w-3/5')}
            >
              {row.text}
            </TruncatedText>
            {word === null ? null : (
              <span
                data-trail-word=""
                className={cn('shrink-0 text-meta', tintClasses(word.tone).text)}
              >
                {word.text}
              </span>
            )}
            {row.outcome === null ? null : (
              <TruncatedText className="min-w-0 flex-1 text-meta text-muted-foreground">
                {row.outcome}
              </TruncatedText>
            )}
          </span>
          {row.kind === 'request' ? (
            <span
              data-trail-results=""
              className="hidden w-32 shrink-0 items-center gap-1 text-meta text-muted-foreground @lg/trail:flex"
            >
              <TrailResults results={row.results} />
            </span>
          ) : agentId === null ? null : (
            <span className="hidden w-32 shrink-0 @lg/trail:flex">
              <AgentWho
                sessionId={sessionId}
                agentId={agentId}
                name={row.who}
                isModelShown={row.kind === 'run' && row.isRoleTitle}
              />
            </span>
          )}
          <span className="flex w-16 shrink-0 items-center justify-end gap-1 text-meta tabular-nums text-faint-foreground">
            {row.isUnread ? <StatusDot tone="unread" size="sm" ariaLabel="Unread" /> : null}
            {row.atMs > 0 ? <RelativeTime iso={new Date(row.atMs).toISOString()} /> : null}
          </span>
        </SelectableRow>
      )}
    </ActivityRunMenu>
  );
};
