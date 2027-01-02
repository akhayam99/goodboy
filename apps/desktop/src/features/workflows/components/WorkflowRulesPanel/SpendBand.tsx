import type { WorkspaceId } from '@goodboy/types';
import { Band, Button } from '@goodboy/ui';
import { useOpenSession } from '../../../../shared/hooks/useOpenSession';
import { useAppStore } from '../../../../store';
import { SettingRow } from '../../../settings/settingRow';
import { NAMES } from '../../../../shared/utils/names';
import { openConnection } from '../../../connections/openConnection';
import { useWorkflowRules } from '../../hooks/useWorkflowRules';
import { DefaultLimitSetting } from './DefaultLimitSetting';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const SpendBand = ({ workspaceId }: Props) => {
  const sessionId = useAppStore((state) => state.currentSessionId);
  const openSession = useOpenSession();
  const { rules, patch } = useWorkflowRules({ workspaceId });
  return (
    <Band inset="content" ariaLabel={NAMES.spendCaps}>
      <DefaultLimitSetting workspaceId={workspaceId} rules={rules} patch={patch} />
      <SettingRow label="Limit for each month" help="One for each agent account.">
        <Button size="sm" variant="ghost" onClick={() => openConnection({ focus: null })}>
          {`Open ${NAMES.accounts}`}
        </Button>
      </SettingRow>
      <SettingRow label="Limit for one session" help="Under the title of a session, on its cost.">
        {sessionId === null ? null : (
          <Button size="sm" variant="ghost" onClick={() => openSession({ sessionId })}>
            Open the last session
          </Button>
        )}
      </SettingRow>
    </Band>
  );
};
