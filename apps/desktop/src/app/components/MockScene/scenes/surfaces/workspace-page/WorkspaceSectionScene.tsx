import { workspaceAddressOf } from '../../../../../../features/workspace/workspaceAddressOf';
import { WorkspacePageScene } from './WorkspacePageScene';

type Props = {
  readonly section?: string;
  readonly seed?: () => void;
};

export const WorkspaceSectionScene = ({ section, seed }: Props) => {
  const address = workspaceAddressOf({ section });
  return (
    <WorkspacePageScene
      tab={address.tab}
      {...(address.section !== null && { section: address.section })}
      {...(seed !== undefined && { seed })}
    />
  );
};
