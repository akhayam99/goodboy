import type { ReactNode } from 'react';
import { Button, OptionalTooltip } from '@goodboy/ui';
import type { SessionId, Workflow, WorkspaceId } from '@goodboy/types';
import { NAMES } from '../../../../shared/utils/names';
import type { AutoTreeLimitModel } from '../../../auto/useAutoTreeLimit';
import { limitKindOfRoute } from '../../startRun/limitKindOfRoute';
import { routeLineOf } from '../../startRun/routeLineOf';
import { AUTO_RUN_AS } from '../../startRun/runAsOf';
import { RUN_ROUTE_COPY } from '../../startRun/runRouteCopy';
import { RunModelChip } from '../StartRun/RunModelChip';
import { StartRunBranchChip } from '../StartRun/StartRunBranchChip';
import type { StartRunModel } from '../StartRun/useStartRun';
import { StartForm, type StartFieldSlots } from './StartForm';
import { StartWorkflowControl } from './StartWorkflowControl';
import { useStartWorkflowOffer } from './useStartWorkflowOffer';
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

type TakeParams = {
  readonly workflow: Workflow;
};

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly sessionId: SessionId | null;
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

export const RunsStartForm = ({
  workspaceId,
  sessionId,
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
  const kind = runAs.kind === 'preset' ? 'preset' : null;
  const hasText = run.text.trim() !== '';
  const isAutoLead = route.route.shape === 'lead';
  const isPlan = route.route.shape === 'plan';
  const asks = startAsksOf({ kind, isAutoLead, isPlan });
  const guidanceReader = startGuidanceReaderOf({ kind, isAutoLead, isPlan });
  const limitKind = startLimitKindOf({
    kind,
    routeKind: limitKindOfRoute({ route: route.route }),
  });
  const isRouting = kind === null;
  const shownHint = isRouting && hasText ? routeLineOf({ result: route }) : null;
  const workflow =
    runAs.kind === 'preset'
      ? (presets.find((preset) => preset.id === runAs.presetId) ?? null)
      : null;
  const closeness = runAs.kind === 'preset' ? (runAs.closeness ?? 'follow') : 'follow';
  const takeWorkflow = ({ workflow: next }: TakeParams): void =>
    run.setRunAs({ kind: 'preset', presetId: next.id, closeness: 'follow' });
  const offer = useStartWorkflowOffer({
    text: run.text,
    presets,
    candidate: kind === null ? run.suggestion : null,
    takenId: workflow === null ? null : workflow.id,
    isDisabled: isStarting,
    isOffered: !isPlanHidden,
    onTake: takeWorkflow,
  });
  const reason = blockedReason ?? startReasonOf({ hasGoal: hasText });

  const note =
    fixedNote !== undefined
      ? fixedNote
      : shownHint !== null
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
    workflow:
      workflow === null || isPlanHidden ? null : (
        <StartWorkflowControl
          workflow={workflow}
          closeness={closeness}
          isDisabled={isStarting}
          onCloseness={({ next }) =>
            runAs.kind === 'preset' ? run.setRunAs({ ...runAs, closeness: next }) : undefined
          }
          onRemove={() => run.setRunAs(AUTO_RUN_AS)}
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
      offer={offer}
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
