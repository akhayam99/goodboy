import type { WorkflowDraft } from '../../../engine';
import type { SaveStatus } from '../../WorkflowsPanel/useWorkflowEditor';

type Params = {
  readonly form: Pick<WorkflowDraft, 'name' | 'steps'>;
  readonly isGenerating: boolean;
  readonly saveStatus: SaveStatus;
};

export const startReasonOf = ({ form, isGenerating, saveStatus }: Params): string | null => {
  if (isGenerating) {
    return 'Wait for the steps to be drafted';
  }
  if (saveStatus === 'saved') {
    return null;
  }
  if (form.name.trim() === '') {
    return 'Name the workflow first';
  }
  if (form.steps.some((step) => step.name.trim() === '')) {
    return 'Name every step first';
  }
  return saveStatus === 'saving'
    ? 'Wait until the workflow is saved'
    : "The last change isn't saved. Fix it first";
};
