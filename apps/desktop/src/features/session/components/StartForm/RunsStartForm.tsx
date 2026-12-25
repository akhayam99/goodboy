import type { ReactNode } from 'react';
import { Button, OptionalTooltip } from '@goodboy/ui';
import type { SessionId, Workflow, WorkspaceId } from '@goodboy/types';
import { NAMES } from '../../../../shared/utils/names';
import type { AutoTreeLimitModel } from '../../../auto/useAutoTreeLimit';
import { limitKindOfRoute } from '../../startRun/limitKindOfRoute';
import { routeLineOf } from '../../startRun/routeLineOf';
import { AUTO_RUN_AS } from '../../startRun/runAsOf';
import { RUN_ROUTE_COPY } from '../../startRun/runRouteCopy';
import { RunWeightChip } from '../StartRun/RunWeightChip';
import { StartRunBranchChip } from '../StartRun/StartRunBranchChip';
import type { StartRunModel } from '../StartRun/useStartRun';
import { StartForm, type StartFieldSlots } from './StartForm';
import { StartWorkflowControl } from './StartWorkflowControl';
import { useStartWorkflowOffer } from './useStartWorkflowOffer';
import { startFormNoteOf, startLimitKindOf, startReasonOf } from './startFormWords';
import { LEVEL_REACH } from '../../../../shared/utils/levelReach';
import { useMergeReachSetting } from '../../../../shared/hooks/useMergeReachSetting';
import { usePullRequestFromSetting } from '../../../../shared/hooks/usePullRequestFromSetting';
import { useModeHold } from '../../../../shared/hooks/useModeHold';
import { modeHoldLineOf } from '../../../permissions/modeHoldLineOf';
import { startSettingItemsOf } from './startSettingItemsOf';
import { useStartHintAsk } from './useStartHintAsk';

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

  const reach = LEVEL_REACH[useMergeReachSetting({ workspaceId })];
  const pullRequestFrom = usePullRequestFromSetting({ workspaceId });
  const hold = useModeHold({ workspaceId, sessionId });
  const hintAsk = useStartHintAsk({ workspaceId, picked: run.guidance, offer });
  const settings = startSettingItemsOf({
    isGuidanceShown: hintAsk.isShown,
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
    level: {
      value: run.level,
      workspaceLevel: run.workspaceLevel,
      hold,
      onPick: ({ next }) => run.setLevel(next),
    },
    guidance: {
      value: run.guidance,
      onPick: ({ next }) => run.setGuidance(next),
    },
    limit: { view: limit.view, kind: limitKind },
  });

  return (
    <StartForm
      offer={hintAsk.offer}
      model={<RunWeightChip workspaceId={workspaceId} model={run.model} isDisabled={isStarting} />}
      hint={shownHint}
      isRouteHint={isRouting && hasText}
      settings={settings}
      held={modeHoldLineOf({ level: run.level, hold })}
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
