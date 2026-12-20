import type { WorkspaceId } from '@goodboy/types';
import { Band } from '@goodboy/ui';
import { NAMES } from '../../../../shared/utils/names';
import { useWorkflowRules } from '../../hooks/useWorkflowRules';
import { DefaultLimitSetting } from './DefaultLimitSetting';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const SpendBand = ({ workspaceId }: Props) => {
  const { rules, patch } = useWorkflowRules({ workspaceId });
  return (
    <Band
      inset="content"
      label={NAMES.spendEachRun}
      ariaLabel={NAMES.spendEachRun}
      headingLevel={2}
    >
      <DefaultLimitSetting workspaceId={workspaceId} rules={rules} patch={patch} />
    </Band>
  );
};
