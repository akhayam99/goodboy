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
import { RunModelChip } from '../StartRun/RunModelChip';
import type { RunModelView } from '../StartRun/useRunModel';
import type { StartRunModel } from '../StartRun/useStartRun';
import { StartForm, type StartFieldSlots } from './StartForm';
import { startShapeOfFormKind, type StartFormKind } from './startFormKinds';
import { StartWorkflowControl } from './StartWorkflowControl';
import { useDraftStartKind } from './useDraftStartKind';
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

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly match: ProjectMatch | null;
  readonly shapeRun: StartShapeModel;
  readonly autoRun: StartRunModel;
  readonly limit: AutoTreeLimitModel;
  readonly model: RunModelView;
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
        autonomy: current.autonomy,
        guidance: current.guidance,
      };
    }),
  );
  const hasGoal = useAppStore(
    (state) => selectSessionDraft({ state, workspaceId }).workflowGoal.trim() !== '',
  );
  const hasTask = useAppStore(
    (state) => selectSessionDraft({ state, workspaceId }).pickedIssues.length > 0,
  );
  const templates = useAppStore((state) => state.phaseTemplates[workspaceId] ?? EMPTY_ARRAY);
  const patchSessionDraft = useAppStore((state) => state.patchSessionDraft);
  const discardSessionDraft = useAppStore((state) => state.discardSessionDraft);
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
  const isAutoLead = route.route.shape === 'lead';
  const isPlan = route.route.shape === 'plan';
  const asks = startAsksOf({ kind, isAutoLead, isPlan });
  const guidanceReader = startGuidanceReaderOf({ kind, isAutoLead, isPlan });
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
    isOffered: true,
    onTake: ({ workflow: next }) => pickKind({ next: 'preset', workflowId: next.id }),
  });

  const reach = useMergeReachLine({ workspaceId });
  const pullRequestFrom = usePullRequestFromSetting({ workspaceId });
  const settings = startSettingItemsOf({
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
    asks,
    level: {
      value: autoRun.level,
      workspaceLevel: autoRun.workspaceLevel,
      onPick: ({ next }) => autoRun.setLevel(next),
    },
    autonomy: {
      value: draft.autonomy,
      onPick: ({ next }) => patchSessionDraft({ workspaceId, patch: { autonomy: next } }),
    },
    guidance: {
      value: draft.guidance,
      reader: guidanceReader,
      onPick: ({ next }) => patchSessionDraft({ workspaceId, patch: { guidance: next } }),
    },
    limit: { view: limit.view, kind: limitKind },
  });

  return (
    <StartForm
      offer={offer}
      model={<RunModelChip workspaceId={workspaceId} model={model} isDisabled={isDisabled} />}
      hint={hint}
      isRouteHint={isRouteHint}
      settings={settings}
      note={
        kind === 'preset'
          ? startFormNoteOf({ kind, workflow, closeness: draft.presetCloseness })
          : null
      }
      error={run.error}
      field={field}
    >
      {(hasGoal || hasTask) && !isDisabled ? (
        <Button variant="ghost" size="sm" onClick={() => discardSessionDraft({ workspaceId })}>
          {START_KIND_COPY.discard}
        </Button>
      ) : null}
      <OptionalTooltip content={reason}>
        <span className="inline-flex">
          <Button
            size="sm"
            data-demo-anchor="draft-start"
            disabled={reason !== null || isDisabled}
            isBusy={isDisabled}
            busyLabel={START_KIND_COPY.starting}
            onClick={() => void run.start()}
          >
            {run.error === null ? NAMES.start : NAMES.retry}
          </Button>
        </span>
      </OptionalTooltip>
    </StartForm>
  );
};
