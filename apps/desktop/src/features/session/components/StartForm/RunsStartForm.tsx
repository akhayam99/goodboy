import type { ReactNode } from 'react';
import { Button, OptionalTooltip } from '@goodboy/ui';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import { NAMES } from '../../../../shared/utils/names';
import type { AutoTreeLimitModel } from '../../../auto/useAutoTreeLimit';
import type { AgentKind } from '../../agent-kind';
import { limitKindOfRoute } from '../../startRun/limitKindOfRoute';
import { routeLineOf } from '../../startRun/routeLineOf';
import { AUTO_RUN_AS } from '../../startRun/runAsOf';
import { RUN_ROUTE_COPY } from '../../startRun/runRouteCopy';
import { StartRoleField } from '../SessionKickoff/StartRoleField';
import { RunModelChip } from '../StartRun/RunModelChip';
import { StartRunBranchChip } from '../StartRun/StartRunBranchChip';
import type { StartRunModel } from '../StartRun/useStartRun';
import { liveStepsOf } from './liveStepsOf';
import { StartForm, type StartFieldSlots } from './StartForm';
import { runAsOfStartFormKind, startFormKindOfRunAs } from './runAsOfStartKind';
import { StartPlanRow, type StartPlanKind } from './StartPlanRow';
import { StartWorkflowPill } from './StartWorkflowPill';
import { StartWorkflowSteps } from './StartWorkflowSteps';
import {
  startAsksOf,
  startFormNoteOf,
  startGuidanceReaderOf,
  startLimitKindOf,
  startReasonOf,
} from './startFormWords';
import { useMergeReachLine } from '../../../../shared/hooks/useMergeReachLine';
import { usePullRequestFromSetting } from '../../../../shared/hooks/usePullRequestFromSetting';
import { startSettingItemsOf } from './startSettingItemsOf';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly sessionId: SessionId | null;
  readonly role: AgentKind | null;
  readonly run: StartRunModel;
  readonly limit: AutoTreeLimitModel;
  readonly demoAnchor?: string;
  readonly field: (slots: StartFieldSlots) => ReactNode;
  readonly actions: ReactNode;
  readonly note?: string | null;
  readonly blockedReason?: string | null;
  readonly canDiscard?: boolean;
  readonly isBranchLocked?: boolean;
  readonly isPlanHidden?: boolean;
};

type PickParams = {
  readonly next: StartPlanKind;
};

export const RunsStartForm = ({
  workspaceId,
  sessionId,
  role,
  run,
  limit,
  demoAnchor,
  field,
  actions,
  note: fixedNote,
  blockedReason = null,
  canDiscard = true,
  isBranchLocked = false,
  isPlanHidden = false,
}: Props) => {
  const { runAs, route, presets, isStarting } = run;
  const isPinned = role !== null;
  const kind = isPinned ? 'agent' : startFormKindOfRunAs({ runAs });
  const hasText = run.text.trim() !== '';
  const isAutoLead = route.route.shape === 'lead' && route.role === null;
  const isPlan = route.route.shape === 'plan';
  const asks = startAsksOf({ kind, isAutoLead, isPlan });
  const guidanceReader = startGuidanceReaderOf({ kind, isAutoLead, isPlan });
  const limitKind = startLimitKindOf({
    kind,
    routeKind: limitKindOfRoute({ route: route.route }),
  });
  const isRouting = isPinned || kind === null;
  const shownHint = isRouting && hasText ? routeLineOf({ result: route }) : null;
  const workflow =
    runAs.kind === 'preset'
      ? (presets.find((preset) => preset.id === runAs.presetId) ?? null)
      : null;
  const closeness = runAs.kind === 'preset' ? (runAs.closeness ?? 'follow') : 'follow';
  const steps = liveStepsOf({ workflow });
  const suggestion = kind === null ? run.suggestion : null;
  const reason = blockedReason ?? startReasonOf({ hasGoal: hasText });

  const pickKind = ({ next }: PickParams): void => {
    if (next === (kind === 'agent' ? 'agent' : 'lead')) {
      return;
    }
    run.setRunAs(runAsOfStartFormKind({ kind: next, presets }));
  };
  const note =
    fixedNote !== undefined
      ? fixedNote
      : isPinned || shownHint !== null
        ? null
        : startFormNoteOf({ kind, workflow, closeness });

  const reach = useMergeReachLine({ workspaceId });
  const pullRequestFrom = usePullRequestFromSetting({ workspaceId });
  const settings = startSettingItemsOf({
    reach,
    pullRequestFrom,
    kind,
    workspaceId,
    isDisabled: isStarting,
    where:
      sessionId === null ? null : (
        <StartRunBranchChip
          sessionId={sessionId}
          mountId={run.mountId}
          isDisabled={isStarting || isBranchLocked}
          onChange={run.setMountId}
        />
      ),
    asks,
    level: {
      value: run.level,
      workspaceLevel: run.workspaceLevel,
      onPick: ({ next }) => run.setLevel(next),
    },
    autonomy: { value: run.autonomy, onPick: ({ next }) => run.setAutonomy(next) },
    guidance: {
      value: run.guidance,
      reader: guidanceReader,
      onPick: ({ next }) => run.setGuidance(next),
    },
    limit: { view: limit.view, kind: limitKind },
  });

  return (
    <StartForm
      plan={
        isPinned || isPlanHidden ? null : (
          <StartPlanRow
            kind={kind ?? 'lead'}
            isDisabled={isStarting}
            onPick={(next) => pickKind({ next })}
            pick={
              runAs.kind === 'role' ? (
                <StartRoleField
                  value={runAs.role}
                  isDisabled={isStarting}
                  onChange={(next) => run.setRunAs({ kind: 'role', role: next })}
                />
              ) : (
                <StartWorkflowPill
                  presets={presets}
                  workflow={workflow}
                  likely={suggestion}
                  closeness={closeness}
                  isDisabled={isStarting}
                  onPick={({ next }) =>
                    run.setRunAs(
                      next === null
                        ? AUTO_RUN_AS
                        : {
                            kind: 'preset',
                            presetId: next.id,
                            closeness: runAs.kind === 'preset' ? closeness : 'adapt',
                          },
                    )
                  }
                  onCloseness={({ next }) =>
                    runAs.kind === 'preset'
                      ? run.setRunAs({ ...runAs, closeness: next })
                      : undefined
                  }
                />
              )
            }
            detail={steps.length > 0 ? <StartWorkflowSteps steps={steps} /> : null}
          />
        )
      }
      model={<RunModelChip workspaceId={workspaceId} model={run.model} isDisabled={isStarting} />}
      hint={shownHint}
      isRouteHint={isRouting && hasText}
      settings={settings}
      note={note}
      blocked={blockedReason}
      error={run.error}
      field={field}
    >
      {actions}
      {canDiscard && hasText && !isStarting ? (
        <Button variant="ghost" size="sm" onClick={run.discard}>
          {RUN_ROUTE_COPY.discard}
        </Button>
      ) : null}
      <OptionalTooltip content={blockedReason === null ? reason : null}>
        <span className="inline-flex">
          <Button
            size="sm"
            disabled={reason !== null || isStarting}
            isBusy={isStarting}
            busyLabel={RUN_ROUTE_COPY.starting}
            onClick={() => void run.start()}
            data-demo-anchor={demoAnchor}
          >
            {run.error === null ? NAMES.start : NAMES.retry}
          </Button>
        </span>
      </OptionalTooltip>
    </StartForm>
  );
};
