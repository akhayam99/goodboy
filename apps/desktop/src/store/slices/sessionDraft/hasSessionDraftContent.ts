import type { SessionDraft } from './state';

type Params = {
  readonly draft: SessionDraft;
};

export const hasSessionDraftContent = ({ draft }: Params): boolean =>
  draft.pickedIssues.length > 0 ||
  draft.workflowGoal.trim() !== '' ||
  draft.workflowId !== null ||
  draft.agentPrompt.trim() !== '' ||
  draft.autoGoal.trim() !== '';
