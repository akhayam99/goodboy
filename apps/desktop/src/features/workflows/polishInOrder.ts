import type { StepPolishDeps } from '@goodboy/core/workflows';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../store';

type RunDeps = Omit<StepPolishDeps, 'invokeFn'>;

export type ProsePolishDeps = RunDeps & {
  readonly workspaceId: WorkspaceId;
};

type Params = {
  readonly deps: ProsePolishDeps;
  readonly run: (deps: RunDeps) => Promise<string | null>;
};

export const polishInOrder = async ({ deps, run }: Params): Promise<string | null> => {
  const { workspaceId, workingDir, ...first } = deps;
  const answer = await useAppStore.getState().runSideJob({
    first,
    workspaceId,
    run: ({ ...model }) => run({ ...model, ...(workingDir !== undefined && { workingDir }) }),
  });
  return answer.value;
};
