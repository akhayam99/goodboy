import type { SessionDraft } from '../../../../store/slices/sessionDraft/state';

type Params = {
  readonly draft: SessionDraft;
};

export const isStartDraftHeld = ({ draft }: Params): boolean =>
  draft.workflowGoal !== '' ||
  draft.pickedIssues.length > 0 ||
  draft.workflowId !== null ||
  draft.isStarting ||
  draft.startError !== null;
