import type { WorkspaceId } from '@goodboy/types';
import type { StageOutcome } from '../../store/slices/shellStage/types';
import { noteStageRefusal } from './noteStageRefusal';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly outcome: StageOutcome;
};

export const noteStageOutcome = ({ workspaceId, outcome }: Params): StageOutcome => {
  if (!outcome.isDone && outcome.sentence !== null) {
    noteStageRefusal({ workspaceId, sentence: outcome.sentence });
  }
  return outcome;
};
