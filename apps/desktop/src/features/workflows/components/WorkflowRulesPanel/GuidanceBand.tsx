import type { WorkflowRules, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { NOTHING_CHANGED } from '../../../../store/slices/notifications/errorRecovery';
import { useWorkflowRules } from '../../hooks/useWorkflowRules';
import { RulesGuidanceBand } from './RulesGuidanceBand';

type Props = {
  readonly workspaceId: WorkspaceId;
};

type SaveParams = {
  readonly next: Partial<WorkflowRules>;
};

export const GuidanceBand = ({ workspaceId }: Props) => {
  const { rules, patch } = useWorkflowRules({ workspaceId });
  const reportError = useAppStore((state) => state.reportError);
  const save = ({ next }: SaveParams) => {
    void patch(next).catch((error: unknown) => {
      void reportError({
        title: "Couldn't save the run defaults",
        error,
        workspaceId,
        recovery: NOTHING_CHANGED,
      });
    });
  };
  return (
    <RulesGuidanceBand
      workspaceId={workspaceId}
      rules={rules}
      onChange={(next) => save({ next })}
    />
  );
};
