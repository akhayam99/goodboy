import { useEffect, useRef, type ReactNode } from 'react';
import { toolModeOfLevel } from '@goodboy/core/auto';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { selectSessionDraft } from '../../../../store/slices/sessionDraft/selectSessionDraft';
import type { SessionDraftMount } from '../../../../store/slices/sessionDraft/startSessionFromDraft';
import { useLaunchMount } from '../../../inbox/useLaunchMount';
import { useAutoTreeLimit } from '../../../auto/useAutoTreeLimit';
import { useRunModel } from '../StartRun/useRunModel';
import { useStartRun } from '../StartRun/useStartRun';
import { runModelSlotOfShape } from '../../startRun/runModelSlotOf';
import { NewSessionStartForm } from '../StartForm/NewSessionStartForm';
import { useDraftStartKind } from '../StartForm/useDraftStartKind';
import { useDraftAgentModel } from '../StartForm/useDraftAgentModel';
import { StartBranchNotice } from './StartBranchNotice';
import { StartTaskField } from './StartTaskField';
import { useHydrateSessionDraft } from './useHydrateSessionDraft';
import { useStartShape } from './useStartShape';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly notice?: ReactNode;
};

export const SessionKickoff = ({ workspaceId, notice }: Props) => {
  const pickedIssues = useAppStore(
    (state) => selectSessionDraft({ state, workspaceId }).pickedIssues,
  );
  const projectIds = useAppStore((state) => selectSessionDraft({ state, workspaceId }).projectIds);
  const startShape = useAppStore((state) => selectSessionDraft({ state, workspaceId }).startShape);
  const isStarting = useAppStore((state) => selectSessionDraft({ state, workspaceId }).isStarting);
  const patchSessionDraft = useAppStore((state) => state.patchSessionDraft);
  const [first] = pickedIssues;
  const launch = useLaunchMount({
    workspaceId,
    source:
      first === undefined
        ? null
        : { provider: first.provider, url: first.url, sentryProject: first.sentryProject ?? null },
  });
  const suggestedId = launch?.selectedId ?? null;
  const projectId = projectIds[0] ?? null;
  const mount: SessionDraftMount | null =
    launch === null || projectId === null || projectId !== suggestedId
      ? null
      : { projectId, reason: launch.reason };
  const prefilledRef = useRef<string | null>(null);
  useHydrateSessionDraft({ workspaceId });
  const limit = useAutoTreeLimit({ workspaceId });
  const agentKind = useAppStore((state) => selectSessionDraft({ state, workspaceId }).agentKind);
  const kind = useDraftStartKind({ workspaceId });
  const shapeModel = useRunModel({
    workspaceId,
    sessionId: null,
    slot: runModelSlotOfShape({ shape: startShape ?? 'autoAgent', agentKind }),
  });
  const autoRun = useStartRun({
    workspaceId,
    sessionId: null,
    mount,
    prepare: limit.start,
    settleLimit: limit.settle,
  });
  const shapeRun = useStartShape({
    workspaceId,
    mount,
    prepare: limit.start,
    settleLimit: limit.settle,
    model: shapeModel,
    level: autoRun.pickedLevel,
    toolMode: toolModeOfLevel({ level: autoRun.level }),
    files: autoRun.files,
  });

  useEffect(() => {
    if (suggestedId === null || prefilledRef.current === suggestedId) {
      return;
    }
    prefilledRef.current = suggestedId;
    if (projectIds.length === 0) {
      patchSessionDraft({ workspaceId, patch: { projectIds: [suggestedId] } });
    }
  }, [patchSessionDraft, projectIds.length, suggestedId, workspaceId]);

  const agentModel = useDraftAgentModel({ workspaceId, base: shapeModel });
  const model = kind === null ? autoRun.model : kind === 'agent' ? agentModel : shapeModel;
  const match = launch === null ? null : { projectId: launch.selectedId, reason: launch.reason };
  const isBusy = isStarting || shapeRun.isStarting || autoRun.isStarting;
  const hasGoal = autoRun.text.trim() !== '';

  return (
    <section aria-label="Kickoff" className="flex flex-col gap-6">
      <NewSessionStartForm
        workspaceId={workspaceId}
        match={match}
        shapeRun={shapeRun}
        autoRun={autoRun}
        limit={limit}
        model={model}
        field={(slots) => (
          <>
            <StartTaskField
              workspaceId={workspaceId}
              isDisabled={isBusy}
              isSubmitBlocked={!hasGoal || isBusy}
              files={autoRun.files}
              filesNotice={autoRun.filesNotice}
              slots={slots}
              onSubmit={() => void (kind === null ? autoRun.start() : shapeRun.start())}
            />
            <StartBranchNotice workspaceId={workspaceId} isDisabled={isBusy} />
          </>
        )}
      />
      {notice === undefined || notice === null ? null : (
        <div data-slot="kickoff-notice">{notice}</div>
      )}
    </section>
  );
};
