import { useAppStore } from '../../../store';
import { workspaceBrowserScope } from '../../../store/slices/browser/workspaceBrowserScope';
import { LazyBrowserPane } from './LazyBrowserPane';

type Props = {
  readonly onClose: () => void;
};

export const WorkspaceBrowserDock = ({ onClose }: Props) => {
  const workspaceId = useAppStore((state) => state.currentWorkspaceId);
  if (workspaceId === null) {
    return null;
  }
  const scope = workspaceBrowserScope({ workspaceId });
  return <LazyBrowserPane key={scope} sessionId={scope} onClose={onClose} />;
};
