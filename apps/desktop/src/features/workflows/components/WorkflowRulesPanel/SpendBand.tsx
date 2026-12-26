import type { WorkspaceId } from '@goodboy/types';
import { Band, Button } from '@goodboy/ui';
import { NAMES } from '../../../../shared/utils/names';
import { openConnection } from '../../../connections/openConnection';
import { useWorkflowRules } from '../../hooks/useWorkflowRules';
import { DefaultLimitSetting } from './DefaultLimitSetting';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const SpendBand = ({ workspaceId }: Props) => {
  const { rules, patch } = useWorkflowRules({ workspaceId });
  return (
    <Band inset="content" label={NAMES.spend} ariaLabel={NAMES.spend} headingLevel={2}>
      <DefaultLimitSetting workspaceId={workspaceId} rules={rules} patch={patch} />
      <p className="flex flex-wrap items-center gap-1 text-meta text-muted-foreground">
        Each agent account can also have a monthly limit.
        <Button size="xs" variant="ghost" onClick={() => openConnection({ focus: null })}>
          {`Open ${NAMES.accounts}`}
        </Button>
      </p>
    </Band>
  );
};
