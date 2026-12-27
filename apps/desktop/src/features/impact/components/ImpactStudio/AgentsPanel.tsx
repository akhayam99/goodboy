import { useState } from 'react';
import type { TurnRoleInsight } from '@goodboy/db';
import type { ModelOutcomes as Outcomes } from '@goodboy/db/model-outcomes';
import {
  EmptyState,
  ErrorStrip,
  PaneShell,
  StatCard,
  StatCardsSkeleton,
  StudioWidget,
  formatUsd,
} from '@goodboy/ui';
import { HistoryStartNote } from '../../../../shared/components/HistoryStartNote';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../../shared/components/conceptIcons';
import type { PaneFrame } from '../../../../shared/types/paneFrame';
import { NOT_LOADED_HINT, UNKNOWN_VALUE } from '../../../../shared/utils/unknownValue';
import type { ImpactRead } from '../../hooks/useImpactRead';
import type { ImpactRouting } from '../../hooks/useImpactRouting';
import { turnShareOf, type ImpactWindowId } from '../../lib';
import { AgentRoleRow } from './AgentRoleRow';
import { ModelOutcomes } from './ModelOutcomes';

type CostHintParams = {
  readonly insight: TurnRoleInsight;
};

const costHintOf = ({ insight }: CostHintParams): string => {
  if (insight.costPerTurnUsd === null) {
    return 'No cost recorded';
  }
  const perTurn = `${formatUsd(insight.costPerTurnUsd)} per turn`;
  return insight.pricedTurns < insight.turns
    ? `${perTurn}, known for ${insight.pricedTurns} of ${insight.turns} turns`
    : perTurn;
};

type CoverageParams = {
  readonly insight: TurnRoleInsight;
};

const coverageHintOf = ({ insight }: CoverageParams): string =>
  insight.knownTurns === insight.turns
    ? 'Known for every turn'
    : `Known for ${insight.knownTurns} of ${insight.turns} turns`;

const AGENT_TILE_LABELS = ['Agent turns', 'Models you picked', 'Agent cost'] as const;

const HEAD = 'px-2 py-2';

const HEAD_RIGHT = 'px-2 py-2 text-right';

type Props = {
  readonly frame: PaneFrame;
  readonly windowId: ImpactWindowId;
  readonly routing: ImpactRouting;
  readonly outcomes: ImpactRead<Outcomes>;
  readonly historyStartMs: number | null;
};

export const AgentsPanel = ({ frame, windowId, routing, outcomes, historyStartMs }: Props) => {
  const [openRole, setOpenRole] = useState<string | null>(null);
  const insight = routing.insight.data;
  return (
    <PaneShell scroll="body" page="impact" {...frame}>
      <HistoryStartNote startMs={historyStartMs} kept="turns" />
      <ErrorStrip
        labels={routing.insight.error === null ? [] : ['agent turns']}
        error={routing.insight.error}
        onRetry={routing.retry}
      />
      {routing.isLoading ? <StatCardsSkeleton label="Loading agent turns" /> : null}
      <div className="grid grid-cols-2 gap-default lg:grid-cols-3">
        {insight === null ? (
          AGENT_TILE_LABELS.map((label) => (
            <StatCard key={label} label={label} value={UNKNOWN_VALUE} hint={NOT_LOADED_HINT} />
          ))
        ) : (
          <>
            <StatCard label="Agent turns" value={String(insight.turns)} />
            <StatCard
              label="Models you picked"
              value={
                turnShareOf({ part: insight.pinnedTurns, whole: insight.knownTurns }) ??
                UNKNOWN_VALUE
              }
              hint={coverageHintOf({ insight })}
            />
            <StatCard
              label="Agent cost"
              value={insight.costUsd === null ? UNKNOWN_VALUE : formatUsd(insight.costUsd)}
              hint={costHintOf({ insight })}
            />
          </>
        )}
      </div>
      <StudioWidget label="By role">
        {insight !== null && insight.roles.length === 0 ? (
          <EmptyState
            size="section"
            icon={CONCEPT_ICONS.agents}
            tone={CONCEPT_TONE.agents}
            title="No agent turns in this window"
          />
        ) : (
          <table className="w-full text-left text-meta" aria-label="Agent turns by role">
            <thead className="text-meta text-faint-foreground">
              <tr>
                <th className={HEAD}>Role</th>
                <th className={HEAD_RIGHT}>Turns</th>
                <th className={HEAD}>Models</th>
                <th className={HEAD}>Effort</th>
                <th className={HEAD_RIGHT}>Cost</th>
                <th className={HEAD_RIGHT}>Per turn</th>
                <th className={HEAD_RIGHT}>Picked</th>
              </tr>
            </thead>
            <tbody>
              {insight?.roles.map((entry) => (
                <AgentRoleRow
                  key={entry.role}
                  entry={entry}
                  isOpen={openRole === entry.role}
                  onToggle={() => setOpenRole(openRole === entry.role ? null : entry.role)}
                />
              ))}
            </tbody>
          </table>
        )}
      </StudioWidget>
      {insight !== null && insight.knownTurns < insight.turns ? (
        <p className="text-meta text-faint-foreground">
          Picked is shown only where the model choice is known. Other turns stay not known.
        </p>
      ) : null}
      {windowId === 'all' ? (
        <p className="text-meta text-faint-foreground">
          Agent turns are kept for 30 days. Job results are kept for longer.
        </p>
      ) : null}
      <ModelOutcomes outcomes={outcomes} />
    </PaneShell>
  );
};
