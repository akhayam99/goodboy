import { useMemo, type ReactNode } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { Button, OptionalTooltip } from '@goodboy/ui';
import type { Workflow, WorkflowId, WorkspaceId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import type { ProjectMatch } from '../../../../shared/components/ProjectPicker/projectMatch';
import { selectSessionDraft } from '../../../../store/slices/sessionDraft/selectSessionDraft';
import { NAMES } from '../../../../shared/utils/names';
import type { AutoTreeLimitModel } from '../../../auto/useAutoTreeLimit';
import { START_KIND_COPY } from '../../startKind/startKindCopy';
import { limitKindOfRoute } from '../../startRun/limitKindOfRoute';
import { routeLineOf } from '../../startRun/routeLineOf';
import { WhereChip } from '../SessionKickoff/WhereChip';
import type { StartShapeModel } from '../SessionKickoff/useStartShape';
import { RunWeightChip } from '../StartRun/RunWeightChip';
import type { RunModelView } from '../StartRun/useRunModel';
import type { StartRunModel } from '../StartRun/useStartRun';
import { StartForm, type StartFieldSlots } from './StartForm';
import { startShapeOfFormKind, type StartFormKind } from './startFormKinds';
import { StartWorkflowControl } from './StartWorkflowControl';
import { useDraftStartKind } from './useDraftStartKind';
import { useStartWorkflowOffer } from './useStartWorkflowOffer';
import { startFormNoteOf, startLimitKindOf, startReasonOf } from './startFormWords';
import { LEVEL_REACH } from '../../../../shared/utils/levelReach';
import { useMergeReachSetting } from '../../../../shared/hooks/useMergeReachSetting';
import { usePullRequestFromSetting } from '../../../../shared/hooks/usePullRequestFromSetting';
import { useModeHold } from '../../../../shared/hooks/useModeHold';
import { modeHoldLineOf } from '../../../permissions/modeHoldLineOf';
import { startSettingItemsOf } from './startSettingItemsOf';
import { useStartHintAsk } from './useStartHintAsk';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly match: ProjectMatch | null;
  readonly shapeRun: StartShapeModel;
  readonly autoRun: StartRunModel;
  readonly limit: AutoTreeLimitModel;
  readonly model: RunModelView;
  readonly isFolded: boolean;
  readonly onStart: () => void;
  readonly field: (slots: StartFieldSlots) => ReactNode;
};

type PickParams = {
  readonly next: StartFormKind;
  readonly workflowId?: WorkflowId;
};

const NO_PRESETS: ReadonlyArray<Workflow> = [];

export const NewSessionStartForm = ({
  workspaceId,
  match,
  shapeRun,
  autoRun,
  limit,
  model,
  isFolded,
  onStart,
  field,
}: Props) => {
  const draft = useAppStore(
    useShallow((state) => {
      const current = selectSessionDraft({ state, workspaceId });
      return {
        startKind: current.startKind,
        startShape: current.startShape,
        workflowId: current.workflowId,
        presetCloseness: current.presetCloseness,
        guidance: current.guidance,
      };
    }),
  );
  const hasGoal = useAppStore(
    (state) => selectSessionDraft({ state, workspaceId }).workflowGoal.trim() !== '',
  );
  const templates = useAppStore((state) => state.phaseTemplates[workspaceId] ?? EMPTY_ARRAY);
  const patchSessionDraft = useAppStore((state) => state.patchSessionDraft);
  const presets = useMemo(
    () =>
      templates.length === 0 ? NO_PRESETS : templates.filter((entry) => entry.isPreset === true),
    [templates],
  );
  const kind = useDraftStartKind({ workspaceId });
  const run = kind === null ? autoRun : shapeRun;
  const isDisabled = run.isStarting;
  const workflow = presets.find((preset) => preset.id === draft.workflowId) ?? null;
  const reason = startReasonOf({ hasGoal });
  const { route } = autoRun;
  const limitKind = startLimitKindOf({
    kind,
    routeKind: limitKindOfRoute({ route: route.route }),
  });
  const isRouteHint = kind === null && hasGoal;
  const hint = isRouteHint ? routeLineOf({ result: route }) : null;

  const pickKind = ({ next, workflowId }: PickParams): void => {
    if (next === 'lead') {
      patchSessionDraft({
        workspaceId,
        patch: { startKind: 'auto', startShape: null, workflowId: null, hasChosenStart: true },
      });
      return;
    }
    patchSessionDraft({
      workspaceId,
      patch: {
        startKind: 'workflow',
        startShape: startShapeOfFormKind({ kind: next }),
        hasChosenStart: true,
        ...(workflowId !== undefined && { workflowId, presetCloseness: 'follow' }),
      },
    });
  };

  const offer = useStartWorkflowOffer({
    text: autoRun.text,
    presets,
    candidate: kind === null ? autoRun.suggestion : null,
    takenId: kind === 'preset' && workflow !== null ? workflow.id : null,
    isDisabled,
    onTake: ({ workflow: next }) => pickKind({ next: 'preset', workflowId: next.id }),
  });

  const reach = LEVEL_REACH[useMergeReachSetting({ workspaceId })];
  const pullRequestFrom = usePullRequestFromSetting({ workspaceId });
  const hold = useModeHold({ workspaceId, sessionId: null });
  const hintAsk = useStartHintAsk({ workspaceId, picked: draft.guidance, offer });
  const settings = startSettingItemsOf({
    isGuidanceShown: hintAsk.isShown,
    reach,
    pullRequestFrom,
    kind,
    workspaceId,
    isDisabled,
    where: <WhereChip workspaceId={workspaceId} match={match} isDisabled={isDisabled} />,
    workflow:
      kind === 'preset' && workflow !== null ? (
        <StartWorkflowControl
          workflow={workflow}
          closeness={draft.presetCloseness}
          isDisabled={isDisabled}
          onCloseness={({ next }) =>
            patchSessionDraft({ workspaceId, patch: { presetCloseness: next } })
          }
          onRemove={() => pickKind({ next: 'lead' })}
        />
      ) : null,
    level: {
      value: autoRun.level,
      workspaceLevel: autoRun.workspaceLevel,
      hold,
      onPick: ({ next }) => autoRun.setLevel(next),
    },
    guidance: {
      value: draft.guidance,
      onPick: ({ next }) => patchSessionDraft({ workspaceId, patch: { guidance: next } }),
    },
    limit: { view: limit.view, kind: limitKind },
  });

  return (
    <StartForm
      offer={hintAsk.offer}
      model={<RunWeightChip workspaceId={workspaceId} model={model} isDisabled={isDisabled} />}
      hint={hint}
      isRouteHint={isRouteHint}
      settings={settings}
      held={isFolded ? null : modeHoldLineOf({ level: autoRun.level, hold })}
      note={
        kind === 'preset'
          ? startFormNoteOf({ kind, workflow, closeness: draft.presetCloseness })
          : null
      }
      error={run.error}
      field={field}
    >
      <OptionalTooltip content={reason}>
        <span className="inline-flex">
          <Button
            size="sm"
            data-demo-anchor="draft-start"
            disabled={reason !== null || isDisabled}
            isBusy={isDisabled}
            busyLabel={START_KIND_COPY.starting}
            onClick={onStart}
          >
            {run.error === null ? NAMES.start : NAMES.retry}
          </Button>
        </span>
      </OptionalTooltip>
    </StartForm>
  );
};
