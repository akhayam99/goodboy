import type { ReactNode } from 'react';
import { cn, ICON_SIZE, SelectableRow, TruncatedText, tintClasses } from '@goodboy/ui';
import { brandId, type AgentId, type SessionId } from '@goodboy/types';
import { RelativeTime } from '../../../../../shared/components/RelativeTime';
import { ActivityRunMenu } from '../../../central/activity/ActivityRunMenu';
import { AgentRing } from '../AgentRing';
import { AgentWho } from '../AgentWho';
import { trailStateToneOf } from './trailStateToneOf';
import type { TrailFactRow, TrailRunRow } from './trailRowsOf';

type Props = {
  readonly sessionId: SessionId;
  readonly row: TrailRunRow | TrailFactRow;
  readonly isFirst: boolean;
  readonly isLast: boolean;
  readonly label: string | undefined;
  readonly onOpen: (() => void) | undefined;
};

const LINE = 'w-px flex-1';

export const TrailRowView = ({ sessionId, row, isFirst, isLast, label, onOpen }: Props) => {
  const agentId = row.agentId === null ? null : brandId<AgentId>({ value: row.agentId });
  const mark: ReactNode =
    row.kind === 'run' && agentId !== null ? (
      <AgentRing sessionId={sessionId} agentId={agentId} state={row.state} />
    ) : row.kind === 'fact' ? (
      <row.mark.icon
        size={ICON_SIZE.notice}
        aria-hidden
        className={
          row.mark.tone === 'neutral' ? 'text-muted-foreground' : tintClasses(row.mark.tone).icon
        }
      />
    ) : null;
  return (
    <ActivityRunMenu sessionId={sessionId} agentId={row.agentId} runId={row.id}>
      {(menu) => (
        <SelectableRow
          selected={false}
          onClick={onOpen}
          title={label}
          {...(menu !== null && { menu })}
          dataAttributes={{ 'data-trail-row': row.kind }}
          className="relative -left-3 h-10 w-[calc(100%+24px)] min-w-0 shrink-0 items-center gap-default px-3"
        >
          <span aria-hidden className="flex w-6 shrink-0 flex-col items-center gap-1 self-stretch">
            <span className={cn(LINE, !isFirst && 'bg-border')} />
            {mark}
            <span className={cn(LINE, !isLast && 'bg-border')} />
          </span>
          <span className="flex min-w-0 flex-1 items-baseline gap-tight">
            <TruncatedText className="min-w-0 text-ui text-foreground">{row.text}</TruncatedText>
            {row.kind === 'run' ? (
              <span
                data-trail-word=""
                className={cn(
                  'shrink-0 text-meta',
                  tintClasses(trailStateToneOf({ state: row.state })).text,
                )}
              >
                {row.stateWord}
              </span>
            ) : null}
            {row.outcome === null ? null : (
              <TruncatedText className="min-w-0 flex-1 text-meta text-muted-foreground">
                {row.outcome}
              </TruncatedText>
            )}
          </span>
          {agentId === null ? null : (
            <span className="hidden w-32 shrink-0 @lg/trail:flex">
              <AgentWho
                sessionId={sessionId}
                agentId={agentId}
                name={row.who}
                isModelShown={row.kind === 'run' && row.isRoleTitle}
              />
            </span>
          )}
          <span className="w-16 shrink-0 text-right text-meta tabular-nums text-faint-foreground">
            {row.atMs > 0 ? <RelativeTime iso={new Date(row.atMs).toISOString()} /> : null}
          </span>
        </SelectableRow>
      )}
    </ActivityRunMenu>
  );
};
