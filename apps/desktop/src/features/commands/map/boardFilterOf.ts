import type { WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import type { InverseCall, StepOutcome } from '../stepOutcome';

type StateParams = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId;
};

type ApplyParams = StateParams & {
  readonly next: ReadonlyArray<string>;
};

type InverseParams = {
  readonly previous: ReadonlyArray<string>;
  readonly workspaceId: WorkspaceId;
};

const NOT_SAVED = "Couldn't change the filter. It stays as it was.";

export const boardFilterOf = ({ state, workspaceId }: StateParams): ReadonlyArray<string> =>
  state.selectedProjectIds[workspaceId] ?? [];

const inverseOf = ({ previous, workspaceId }: InverseParams): InverseCall | null => {
  const [only] = previous;
  if (previous.length === 0) {
    return { args: { workspace: workspaceId } };
  }
  if (previous.length === 1 && only !== undefined) {
    return { args: { workspace: workspaceId, project: only } };
  }
  return null;
};

export const boardFilterApply = ({ state, workspaceId, next }: ApplyParams): StepOutcome => {
  const previous = boardFilterOf({ state, workspaceId });
  try {
    state.setSelectedProjectIds({ workspaceId, selectedProjectIds: next });
  } catch {
    return { isOk: false, reason: NOT_SAVED };
  }
  const inverse = inverseOf({ previous, workspaceId });
  return {
    isOk: true,
    touched: [{ kind: 'workspace', id: workspaceId }],
    ...(inverse === null ? {} : { inverse }),
  };
};
