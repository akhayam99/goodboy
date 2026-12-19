import { PageTabs } from '@goodboy/ui';
import { WORKSPACE_TABS, type WorkspaceTab } from '../../../features/workspace/workspaceTab';

type Props = {
  readonly value: WorkspaceTab;
  readonly onChange: (tab: WorkspaceTab) => void;
};

export const WorkspaceTabs = ({ value, onChange }: Props) => (
  <PageTabs
    ariaLabel="Workspace sections"
    options={WORKSPACE_TABS}
    value={value}
    onChange={onChange}
  />
);
