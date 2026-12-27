import { useState } from 'react';
import { Button, SectionLabel, SelectableRow, StatusDot, TruncatedText } from '@goodboy/ui';
import { brandId, type AgentId, type SessionId } from '@goodboy/types';
import { agentPlace, useAppStore } from '../../../../../store';
import { useNow } from '../../../../../shared/hooks/useNow';
import type { HeldSlot } from '../../../../../shared/hooks/useHeldSlots';
import type { PointerHold } from '../../../../../shared/hooks/usePointerHold';
import { NAMES } from '../../../../../shared/utils/names';
import { elapsedWordOf } from '../../../central/board/elapsedWordOf';
import { NOW_LIMIT } from '../../../central/now/nowRowsOf';
import { nowTextOf } from '../../../central/now/nowTextOf';
import { STAGE_TONE } from '../../../session-stage';
import { AgentRing } from '../AgentRing';
import type { NowItem } from '../nowItemsOf';
import { NowAgentCard } from './NowAgentCard';

type Props = {
  readonly sessionId: SessionId;
  readonly slots: ReadonlyArray<HeldSlot<NowItem>>;
  readonly hold: PointerHold;
};

type OpenParams = {
  readonly id: string;
};

const CLOCK_MS = 15_000;

const ENDED = 'Ended';

const LINE = 'relative -left-3 min-h-10 w-[calc(100%+24px)] min-w-0 items-center gap-tight px-3';

export const NowSection = ({ sessionId, slots, hold }: Props) => {
  const navigate = useAppStore((state) => state.navigate);
  const [isAll, setIsAll] = useState(false);
  const now = useNow(CLOCK_MS, slots.length > 0);
  if (slots.length === 0) {
    return null;
  }
  const waits = slots.filter(({ item }) => item.kind === 'wait');
  const rows = slots.filter(({ item }) => item.kind === 'row');
  const shown = isAll ? rows : rows.slice(0, NOW_LIMIT);
  const moreCount = rows.length - NOW_LIMIT;
  const open = ({ id }: OpenParams) =>
    navigate({ to: agentPlace({ sessionId, agentId: brandId<AgentId>({ value: id }) }) });
  return (
    <section
      aria-label={NAMES.nowSection}
      data-overview-section="now"
      {...hold.handlers}
      className="flex min-w-0 flex-col gap-1"
    >
      <span className="flex h-7 items-center">
        <SectionLabel label={NAMES.nowSection} headingLevel={2} />
      </span>
      {[...waits, ...shown].map(({ item, isGone }) => {
        const agentId = item.kind === 'row' ? item.row.agentId : item.wait.agentId;
        const since = item.kind === 'row' ? item.row.startedAt : item.wait.since;
        const isWait = item.kind === 'wait';
        return (
          <SelectableRow
            key={item.id}
            selected={false}
            testId={`now-row-${agentId}`}
            dataAttributes={{ 'data-now-wait': isWait ? '' : undefined }}
            onClick={() => open({ id: agentId })}
            className={LINE}
          >
            <AgentRing
              sessionId={sessionId}
              agentId={brandId<AgentId>({ value: agentId })}
              state={isGone ? 'done' : isWait ? 'needsYou' : 'running'}
            />
            <TruncatedText className="min-w-0 max-w-3/5 text-ui text-foreground">
              {item.kind === 'row' ? item.row.who : item.wait.who}
            </TruncatedText>
            <TruncatedText className="min-w-0 flex-1 text-ui text-muted-foreground">
              {isGone ? ENDED : item.kind === 'row' ? nowTextOf({ row: item.row }) : item.wait.text}
            </TruncatedText>
            <NowAgentCard
              sessionId={sessionId}
              agentId={brandId<AgentId>({ value: agentId })}
              name={item.kind === 'row' ? item.row.who : item.wait.who}
            />
            {isGone ? null : (
              <StatusDot
                tone={isWait ? STAGE_TONE.attention : STAGE_TONE.running}
                size="sm"
                pulsing={!isWait}
              />
            )}
            {isGone || since === null ? null : (
              <span className="shrink-0 text-meta tabular-nums text-faint-foreground">
                {elapsedWordOf({ elapsedMs: Math.max(0, now - since) })}
              </span>
            )}
          </SelectableRow>
        );
      })}
      {moreCount > 0 ? (
        <span className="flex">
          <Button
            size="sm"
            variant="quiet"
            isFlush
            aria-expanded={isAll}
            onClick={() => setIsAll((wasAll) => !wasAll)}
          >
            {isAll ? 'Show fewer' : `${moreCount} more`}
          </Button>
        </span>
      ) : null}
    </section>
  );
};
