import { useMemo } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { WorkflowRulesPanel } from '../WorkflowRulesPanel';
import { ReplyLengthBand } from '../WorkflowRulesPanel/ReplyLengthBand';
import { RunsAdvancedBand, SettingRowFocusContext } from '../../../settings/workspaceFieldSurfaces';
import { EveryRunModels } from './EveryRunModels';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const EveryRun = ({ workspaceId }: Props) => {
  const row = useAppStore((state) => state.everyRunFocusRow);
  const setEveryRunFocusRow = useAppStore((state) => state.setEveryRunFocusRow);
  const rowFocus = useMemo(
    () => ({ row, onShown: () => setEveryRunFocusRow({ row: null }) }),
    [row, setEveryRunFocusRow],
  );

  return (
    <SettingRowFocusContext value={rowFocus}>
      <WorkflowRulesPanel
        workspaceId={workspaceId}
        advanced={<RunsAdvancedBand workspaceId={workspaceId} />}
      >
        <ReplyLengthBand workspaceId={workspaceId} />
        <EveryRunModels workspaceId={workspaceId} />
      </WorkflowRulesPanel>
    </SettingRowFocusContext>
  );
};
