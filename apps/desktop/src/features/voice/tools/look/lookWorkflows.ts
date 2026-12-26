import type { WorkspaceId } from '@goodboy/types';
import { countNoun } from '../../../../shared/utils/countNoun';
import type { LookBase } from './lookParams';

type Params = Pick<LookBase, 'state'> & {
  readonly workspaceId: WorkspaceId | null;
};

const MAX_ROWS = 20;
const MAX_TEXT_CHARS = 100;

export const lookWorkflows = ({ state, workspaceId }: Params) => {
  const all = workspaceId === null ? [] : (state.phaseTemplates[workspaceId] ?? []);
  const workflows = all.filter(
    (workflow) => workflow.deletedAt === undefined && workflow.isPreset === true,
  );
  return {
    count: workflows.length,
    workflows: workflows.slice(0, MAX_ROWS).map((workflow) => ({
      name: workflow.name,
      about: workflow.description.slice(0, MAX_TEXT_CHARS),
    })),
    concluded: countNoun({ count: workflows.length, one: 'workflow' }),
  };
};
