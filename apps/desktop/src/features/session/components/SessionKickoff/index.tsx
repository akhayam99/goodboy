import { useEffect, useRef, type ReactNode } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { selectSessionDraft } from '../../../../store/slices/sessionDraft/selectSessionDraft';
import type { SessionDraftMount } from '../../../../store/slices/sessionDraft/startSessionFromDraft';
import { useLaunchMount } from '../../../inbox/useLaunchMount';
import { useAutoTreeLimit } from '../../../auto/useAutoTreeLimit';
import { useRunModel } from '../StartRun/useRunModel';
import { useStartRun } from '../StartRun/useStartRun';
import { useLastWords } from '../../../../shared/hooks/useLastWords';
import { AUTO_AGENT_SLOT } from '../../startRun/runModelSlotOf';
import { NewSessionStartForm } from '../StartForm/NewSessionStartForm';
import { useDraftStartKind } from '../StartForm/useDraftStartKind';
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
  const kind = useDraftStartKind({ workspaceId });
  const shapeModel = useRunModel({
    workspaceId,
    sessionId: null,
    slot: AUTO_AGENT_SLOT,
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

  const model = kind === null ? autoRun.model : shapeModel;
  const match = launch === null ? null : { projectId: launch.selectedId, reason: launch.reason };
  const isBusy = isStarting || shapeRun.isStarting || autoRun.isStarting;
  const hasGoal = autoRun.text.trim() !== '';
  const lastWords = useLastWords<'start'>({
    text: autoRun.text,
    targetKey: workspaceId,
    onSend: () => void (kind === null ? autoRun.start() : shapeRun.start()),
  });

  return (
    <section aria-label="Kickoff" className="flex flex-col gap-section">
      <NewSessionStartForm
        workspaceId={workspaceId}
        match={match}
        shapeRun={shapeRun}
        autoRun={autoRun}
        limit={limit}
        model={model}
        onStart={() => lastWords.submit({ mode: 'start' })}
        field={(slots) => (
          <>
            <StartTaskField
              workspaceId={workspaceId}
              isDisabled={isBusy}
              isSubmitBlocked={(!hasGoal && !lastWords.isDictating) || isBusy}
              files={autoRun.files}
              filesNotice={autoRun.filesNotice}
              slots={slots}
              lastWords={lastWords}
              onSubmit={() => lastWords.submit({ mode: 'start' })}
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
