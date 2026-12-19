import { PageTabs } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { WORKSPACE_TABS, type WorkspaceTab } from '../../../features/workspace/workspaceTab';
import {
  missingFoldersCountOf,
  openFindingsCountOf,
} from '../../../features/workspace/workspaceTabBadges';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly value: WorkspaceTab;
  readonly onChange: (tab: WorkspaceTab) => void;
};

export const WorkspaceTabs = ({ workspaceId, value, onChange }: Props) => {
  const findings = useAppStore((state) => openFindingsCountOf({ state, workspaceId }));
  const missing = useAppStore((state) => missingFoldersCountOf({ state, workspaceId }));
  const options = WORKSPACE_TABS.map((option) => {
    if (option.value === 'rules' && findings > 0) {
      return { ...option, badge: findings };
    }
    if (option.value === 'projects' && missing > 0) {
      return { ...option, badge: missing };
    }
    return option;
  });
  return (
    <PageTabs ariaLabel="Workspace sections" options={options} value={value} onChange={onChange} />
  );
};
