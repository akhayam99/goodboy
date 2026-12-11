import { useBrowserWorkspaceTabs } from '../../shared/hooks/useBrowserWorkspaceTabs';
import { SessionTools } from '../../features/session/components/SessionTools';
import { useAppStore } from '../../store';
import { ToolbarPortal } from './AppFooterBar/FooterTools/ToolbarPortal';

export const ShellToolRail = () => {
  const sessionId = useAppStore((state) =>
    state.appStudio === null ? state.currentSessionId : null,
  );
  useBrowserWorkspaceTabs({ isReload: false });
  return (
    <ToolbarPortal>
      <SessionTools sessionId={sessionId} />
    </ToolbarPortal>
  );
};
