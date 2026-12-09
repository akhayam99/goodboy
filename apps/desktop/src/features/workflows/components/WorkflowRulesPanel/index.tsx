import type { ReactNode } from 'react';
import type { WorkflowRules, WorkspaceId } from '@goodboy/types';
import { Band } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { NAMES } from '../../../../shared/utils/names';
import { useWorkflowRules } from '../../hooks/useWorkflowRules';
import { DefaultLevelSetting } from './DefaultLevelSetting';
import { DefaultLimitSetting } from './DefaultLimitSetting';
import { RulesGuidanceBand } from './RulesGuidanceBand';
import { LEVEL_SETTING_COPY } from '../../levelSettingCopy';
import { NOTHING_CHANGED } from '../../../../store/slices/notifications/errorRecovery';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly children?: ReactNode;
  readonly advanced?: ReactNode;
};

export const WorkflowRulesPanel = ({ workspaceId, children, advanced }: Props) => {
  const { rules, patch } = useWorkflowRules({ workspaceId });
  const reportError = useAppStore((state) => state.reportError);
  const save = (next: Partial<WorkflowRules>) => {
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
    <div data-testid="workflow-rules" className="contents">
      <Band
        inset="content"
        label={LEVEL_SETTING_COPY.band}
        ariaLabel={LEVEL_SETTING_COPY.band}
        headingLevel={2}
      >
        <DefaultLevelSetting workspaceId={workspaceId} />
      </Band>
      <Band inset="content" label={NAMES.spendCap} ariaLabel={NAMES.spendCap} headingLevel={2}>
        <DefaultLimitSetting workspaceId={workspaceId} rules={rules} patch={patch} />
      </Band>
      {children}
      <RulesGuidanceBand workspaceId={workspaceId} rules={rules} onChange={save} />
      {advanced}
    </div>
  );
};
