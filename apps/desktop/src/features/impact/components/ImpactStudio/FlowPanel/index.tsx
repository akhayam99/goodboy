import type { AgentDurations, FlowHealth } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import type { RefObject } from 'react';
import { StatCard, EmptyState, SectionHeader, StatCardsSkeleton } from '@goodboy/ui';
import type { QueryResult } from '../../../../../shared/types/queryResult';
import { countNoun } from '../../../../../shared/utils/countNoun';
import { formatHours } from '../../../utils/formatHours';
import { SessionRows } from '../SessionRows';
import { StudioWidget } from '@goodboy/ui';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../../../shared/components/conceptIcons';
import { NAMES } from '../../../../../shared/utils/names';
import { NOT_LOADED_HINT, UNKNOWN_VALUE } from '../../../../../shared/utils/unknownValue';

const FLOW_TILE_LABELS = ['Median wait for you', NAMES.needsYou, 'Failed agents'] as const;

type Props = {
  readonly sectionRef: RefObject<HTMLElement | null>;
  readonly agentDurations: QueryResult<AgentDurations>;
  readonly flowHealth: QueryResult<FlowHealth>;
  readonly isLoading: boolean;
  readonly onOpenSession: (sessionId: SessionId) => void;
};

export const FlowPanel = ({
  sectionRef,
  agentDurations,
  flowHealth,
  isLoading,
  onOpenSession,
}: Props) => {
  const agents = agentDurations.data;
  const health = flowHealth.data;
  return (
    <section ref={sectionRef} aria-label="Flow" className="flex scroll-mt-4 flex-col gap-tight">
      <SectionHeader label="Flow" headingLevel={2} />
      {isLoading && agents === null && health === null ? (
        <StatCardsSkeleton label="Loading impact metrics" />
      ) : null}
      <div className="flex flex-col gap-default">
        <div className="grid grid-cols-2 gap-default lg:grid-cols-3">
          {health === null ? (
            FLOW_TILE_LABELS.map((label) => (
              <StatCard key={label} label={label} value={UNKNOWN_VALUE} hint={NOT_LOADED_HINT} />
            ))
          ) : (
            <>
              <StatCard
                label="Median wait for you"
                value={formatHours({ hours: health.medianQuestionHours })}
                hint={`${health.answeredQuestions} answered`}
              />
              <StatCard
                label={NAMES.needsYou}
                value={String(health.questionBlockedSessions)}
                hint={`${health.staleQuestions} over a day`}
              />
              <StatCard
                label="Failed agents"
                value={String(health.failedAgents)}
                hint={countNoun({ count: health.budgetAlerts, one: 'budget alert' })}
              />
            </>
          )}
        </div>
        <div className="grid grid-cols-1 gap-default lg:grid-cols-2">
          <StudioWidget label="Agent duration by kind">
            <div className="flex flex-col gap-tight">
              <div className="grid grid-cols-[1fr_auto_auto] items-center gap-default px-2 text-meta text-faint-foreground">
                <span>Kind</span>
                <span className="text-right">Median</span>
                <span className="text-right">Slowest 10%</span>
              </div>
              {agents?.byKind.map((entry) => (
                <div
                  key={entry.kind}
                  className="grid grid-cols-[1fr_auto_auto] items-center gap-default rounded-md px-2 text-meta"
                >
                  <span className="capitalize text-foreground">{entry.kind}</span>
                  <span className="tabular-nums text-muted-foreground">
                    {formatHours({ hours: entry.medianHours })}
                  </span>
                  <span className="tabular-nums text-muted-foreground">
                    {formatHours({ hours: entry.p90Hours })}
                  </span>
                </div>
              ))}
              {agents !== null && agents.byKind.length === 0 ? (
                <EmptyState
                  size="section"
                  icon={CONCEPT_ICONS.agents}
                  tone={CONCEPT_TONE.agents}
                  title="No completed agents in this window"
                />
              ) : null}
            </div>
          </StudioWidget>
          <StudioWidget label="Slowest sessions">
            <SessionRows
              sessions={health?.sessions ?? []}
              valueLabel=""
              formatValue={(value) => formatHours({ hours: value })}
              onOpenSession={onOpenSession}
            />
          </StudioWidget>
        </div>
      </div>
    </section>
  );
};
