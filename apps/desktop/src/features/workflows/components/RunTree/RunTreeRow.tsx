import { ActivityRow, cn, InteractiveRow, TruncatedText, WORK_ROW } from '@goodboy/ui';
import type {
  EffortLevel,
  OpenQuestion,
  PlanWithCount,
  ProviderId,
  RoleModelPreferences,
  Step,
  WorkflowRun,
} from '@goodboy/types';
import { KIND_TO_ROLE } from '../../../session/agent-kind';
import { guidanceSentTo } from '../../../../store/slices/workflows/standingGuidance';
import { isRunHeldForPlan } from '../../../../store/slices/workflows/workflowPlanApproval';
import { isQuestionDelegate } from '../../../context/questionDelegate';
import { RunTreeGuidanceTag } from './RunTreeGuidanceTag';
import { AgentStepRow } from '../../../session/components/SessionWorkspace/parts/TimelinePane/AgentStepRow';
import { TimelineRail } from '../../../session/components/SessionWorkspace/parts/TimelinePane/TimelineRail';
import { TimelineRowMarker } from '../../../session/components/SessionWorkspace/parts/TimelinePane/TimelineRowMarker';
import type { TimelineAgentEntry } from '../../../session/timeline/buildTimelineGroups';
import type { TimelineRowItem } from '../../../session/timeline/buildTimelineStream';
import { railColumnX, type RailRow } from '../../../workTreeModel/railGeometry';
import { TIMELINE_RHYTHM } from '../../../workTreeModel/timelineRhythm';
import { useObjectMenuTrigger } from '../../../actions/useObjectMenuTrigger';
import { answerOf } from './answerOf';
import { runStepOrdinalOf } from './runStepOrdinalOf';
import { runStepTone } from './runStepTone';
import { stuckActionOf } from './stuckActionOf';
import { RunTreeChecklistCells } from './RunTreeChecklistCells';
import { RunTreeContextNote } from './RunTreeContextNote';
import { RunTreeRowActions } from './RunTreeRowActions';
import { rowSlotWidth } from './rowSlotWidth';
import type { RunTreeDensity } from './runTreeDensity';

export type RunTreeRouting = {
  readonly stepById: ReadonlyMap<string, Step>;
  readonly roleModels: RoleModelPreferences | null;
  readonly sessionProvider: ProviderId | null;
  readonly sessionEffort: EffortLevel | null;
  readonly run?: Pick<WorkflowRun, 'executionMode' | 'rulesSnapshot' | 'orchestrationStop'> | null;
};

type Props = {
  readonly density?: RunTreeDensity;
  readonly item: TimelineRowItem;
  readonly entry: TimelineAgentEntry;
  readonly rail: RailRow;
  readonly railWidth: number;
  readonly routing: RunTreeRouting;
  readonly costUsd: number;
  readonly isNested: boolean;
  readonly hasActionColumn: boolean;
  readonly plan: PlanWithCount | null;
  readonly waveLabel?: string | null;
  readonly parentStepName: string | null;
  readonly isSelected: boolean;
  readonly isHighlighted: boolean;
  readonly onHighlight?: (isOn: boolean) => void;
  readonly onSelect: () => void;
  readonly onAnswer: (question: OpenQuestion | null) => void;
};

export const RunTreeRow = ({
  density = 'page',
  item,
  entry,
  rail,
  railWidth,
  routing,
  costUsd,
  isNested,
  hasActionColumn,
  plan,
  waveLabel = null,
  parentStepName,
  isSelected,
  isHighlighted,
  onHighlight,
  onSelect,
  onAnswer,
}: Props) => {
  const { agent } = entry;
  const menu = useObjectMenuTrigger({
    target: { kind: 'agent', sessionId: agent.sessionId, agentId: agent.id },
    anchorKey: `run-tree:${agent.id}`,
  });
  const step =
    !isNested && agent.stepId != null ? (routing.stepById.get(agent.stepId) ?? null) : null;
  const isPage = density === 'page';
  const isChecklist = density === 'checklist';
  const guidance =
    isNested || !isPage
      ? null
      : guidanceSentTo({
          run: routing.run,
          role: step?.role ?? KIND_TO_ROLE[entry.agentKind] ?? null,
        });
  const answer = answerOf({ ask: item.rowState.ask });
  const answersFor = isPage && isQuestionDelegate({ agent }) ? parentStepName : null;
  const waveNote = isNested && isPage ? waveLabel : null;
  const isFixed = density !== 'rail';
  const boxHeight = isFixed ? TIMELINE_RHYTHM.grade[item.grade].height : item.height;
  const slot = rowSlotWidth({ rail, railWidth, isNested, isFixed });
  const markerColumn = isFixed ? Math.min(rail.markerColumn, 1) : rail.markerColumn;
  const stuckAction = isNested
    ? null
    : stuckActionOf({ agent, state: item.rowState, run: routing.run });
  const planAction = isNested || answer !== null ? null : plan;
  const isPlanHeld =
    planAction !== null && planAction.status === 'active' && isRunHeldForPlan({ run: routing.run });
  const label =
    entry.stepLabel == null
      ? agent.name
      : `${agent.workflowRunId == null ? 'Subagent' : 'Step'} ${entry.stepLabel}, ${agent.name}`;

  return (
    <AgentStepRow
      item={item}
      entry={entry}
      step={step}
      roleModels={routing.roleModels}
      sessionProvider={routing.sessionProvider}
      sessionEffort={routing.sessionEffort}
      costUsd={costUsd}
      onOpen={onSelect}
    >
      {({ work, glyph, state, meta, time, cardHandlers }) => (
        <div
          className="flex min-w-0"
          style={{ height: item.height }}
          data-testid={`run-tree-row-${agent.id}`}
          data-highlighted={isHighlighted}
          onMouseEnter={onHighlight === undefined ? undefined : () => onHighlight(true)}
          onMouseLeave={onHighlight === undefined ? undefined : () => onHighlight(false)}
        >
          <span
            className="relative shrink-0"
            style={{ width: slot }}
            data-testid="run-tree-rail-slot"
          >
            <TimelineRail rail={rail} width={slot} />
            {rail.markerY == null ? null : (
              <span
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{ left: railColumnX({ column: markerColumn }), top: rail.markerY }}
                data-rail-column={markerColumn}
              >
                <TimelineRowMarker item={item} progress={work.time?.progress ?? null} />
              </span>
            )}
          </span>
          <div className={cn(WORK_ROW.container, 'flex min-w-0 flex-1 items-end')}>
            <div
              className="flex min-w-0 flex-1"
              style={{ height: boxHeight }}
              onFocus={cardHandlers.onFocus}
              onBlur={cardHandlers.onBlur}
              onKeyDown={cardHandlers.onKeyDown}
              onPointerDown={cardHandlers.onPointerDown}
            >
              <InteractiveRow
                label={label}
                isSelected={isSelected}
                onOpen={onSelect}
                menu={menu}
                frameClassName={cn('min-w-0 flex-1', isHighlighted && 'bg-hover text-foreground')}
                className="flex h-full min-w-0"
              >
                <ActivityRow
                  density="feed"
                  tone={runStepTone({ state: item.rowState })}
                  ordinal={
                    <span data-checklist-cell="step">
                      {runStepOrdinalOf({ entry, isNested, isChecklist })}
                    </span>
                  }
                  ordinalSlot={isChecklist ? 'wide' : 'narrow'}
                  glyph={glyph}
                  textSize={isPage && !isNested ? 'body' : 'ui'}
                  text={
                    <span className="flex min-w-0 items-center gap-2">
                      <TruncatedText
                        isFocusable={!isChecklist}
                        className={cn(WORK_ROW.title, 'flex-1 truncate')}
                      >
                        {agent.name}
                      </TruncatedText>
                      {guidance === null ? null : <RunTreeGuidanceTag text={guidance} />}
                      <RunTreeContextNote answersFor={answersFor} waveLabel={waveNote} />
                    </span>
                  }
                  meta={
                    isChecklist ? (
                      <RunTreeChecklistCells
                        state={item.rowState}
                        duration={time}
                        action={stuckAction}
                        change={
                          isNested
                            ? null
                            : (routing.run?.rulesSnapshot?.planChanges?.find(
                                (candidate) => candidate.agentId === agent.id,
                              ) ?? null)
                        }
                      />
                    ) : (
                      <>
                        {state}
                        {isPage ? stuckAction : null}
                        {isPage ? meta : null}
                        {hasActionColumn ? (
                          <RunTreeRowActions
                            sessionId={agent.sessionId}
                            answer={answer}
                            plan={planAction}
                            isPlanHeld={isPlanHeld}
                            onAnswer={onAnswer}
                          />
                        ) : null}
                      </>
                    )
                  }
                />
              </InteractiveRow>
            </div>
          </div>
        </div>
      )}
    </AgentStepRow>
  );
};
