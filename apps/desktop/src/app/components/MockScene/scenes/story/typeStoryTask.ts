import { linearIssueCandidate } from '../../../../../features/integrations/issueCandidateOf';
import { useAppStore } from '../../../../../store';
import { STORY_TASK } from './storyContent';
import { storyIssuesOf } from './storyIssues';

const TYPE_STEP_MS = 24;
const TYPE_CHUNK = 3;
const READING_MS = 700;

export const typeStoryTask = (): boolean => {
  const { currentWorkspaceId: workspaceId, workspaceIntegrations } = useAppStore.getState();
  if (workspaceId === null) {
    return false;
  }
  const hasLinear = (workspaceIntegrations[workspaceId] ?? []).some(
    (binding) => binding.provider === 'linear',
  );
  const [issue] = storyIssuesOf();
  if (!hasLinear || issue === undefined) {
    return false;
  }
  window.setTimeout(() => {
    useAppStore.getState().patchSessionDraft({
      workspaceId,
      patch: { pickedIssues: [linearIssueCandidate(issue)], workflowGoal: '' },
    });
    let length = 0;
    const timer = window.setInterval(() => {
      length = Math.min(length + TYPE_CHUNK, STORY_TASK.length);
      useAppStore
        .getState()
        .patchSessionDraft({ workspaceId, patch: { workflowGoal: STORY_TASK.slice(0, length) } });
      if (length === STORY_TASK.length) {
        window.clearInterval(timer);
      }
    }, TYPE_STEP_MS);
  }, READING_MS);
  return true;
};
