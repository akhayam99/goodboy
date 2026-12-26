import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { selectSessionDraft } from '../../../store/slices/sessionDraft/selectSessionDraft';
import type { SessionDraft } from '../../../store/slices/sessionDraft/state';
import { explainTaskOf } from '../FirstTask/explainTaskOf';

type Params = {
  readonly from: WorkspaceId | null;
  readonly to: WorkspaceId;
};

export const carryTask = ({ from, to }: Params): void => {
  if (from === null || from === to) {
    return;
  }
  const state = useAppStore.getState();
  const { workflowGoal, heldGoal, agentPrompt, autoGoal } = selectSessionDraft({
    state,
    workspaceId: from,
  });
  const isExplain = state.projects.some(
    (project) => workflowGoal.trim() === explainTaskOf({ folderName: project.name }),
  );
  const text: Partial<SessionDraft> = {
    workflowGoal: isExplain ? heldGoal : workflowGoal,
    heldGoal: isExplain ? '' : heldGoal,
    agentPrompt,
    autoGoal,
  };
  if (Object.values(text).every((value) => value === '')) {
    return;
  }
  state.patchSessionDraft({ workspaceId: to, patch: text });
};
