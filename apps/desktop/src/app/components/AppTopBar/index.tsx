import type { ProviderId } from '@goodboy/types';
import { IphoneEntry } from '../../../features/companion/components/IphoneEntry';
import { useIsMainWindow } from '../../../features/workspace/useIsMainWindow';
import { NotificationCenter } from '../../../features/notifications/components/NotificationCenter';
import { SessionsPopover } from '../../../features/workspace/components/SessionsPopover';
import { RepoEntry } from '../../../features/workspace/components/RepoEntry';
import { FolderGitWatch } from '../../../features/workspace/components/FolderGitWatch';
import { useCurrentWorkspace } from '../../../store';
import type { RunningScript } from '../../../features/scripts/hooks/useRunningScripts';
import { useColumnPlace } from '../../hooks/useColumnPlace';
import { CommandCenter } from './CommandCenter';
import { HostReachabilityLine } from './HostReachabilityLine';
import { LimitsStrip } from './LimitsStrip';
import { NeedsYouFeedback } from './NeedsYouFeedback';
import { NowChip } from './NowChip';
import { NavCluster } from './NavCluster';
import { PenButton } from './PenButton';
import { SpendButton } from './SpendButton';

type Props = {
  readonly onOpenSpend: () => void;
  readonly onOpenScript: (run: RunningScript) => void;
  readonly openProviderId?: ProviderId | null;
};

export const AppTopBar = ({ onOpenSpend, onOpenScript, openProviderId = null }: Props) => {
  const workspace = useCurrentWorkspace();
  const place = useColumnPlace();
  const isMainWindow = useIsMainWindow();
  return (
    <>
      <div
        data-tauri-drag-region="deep"
        data-top-bar=""
        className="@container/topbar grid h-9 shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(max-content,1fr)] items-center gap-2 px-2"
      >
        <div className="col-start-1 flex pl-(--titlebar-inset) min-w-0 items-center gap-1">
          <SessionsPopover />
          {workspace === null || workspace === undefined ? null : (
            <>
              <FolderGitWatch workspaceId={workspace.id} />
              <RepoEntry workspaceId={workspace.id} />
            </>
          )}
        </div>

        <div className="col-start-2 flex min-w-0 items-center justify-center gap-2">
          <NavCluster />
          <CommandCenter />
          <PenButton />
        </div>

        <div className="col-start-3 flex items-center justify-end gap-1">
          <NeedsYouFeedback />

          <NowChip onOpenScript={onOpenScript} />

          <LimitsStrip openProviderId={openProviderId} />

          <SpendButton onOpenSpend={onOpenSpend} />

          {isMainWindow ? <IphoneEntry /> : null}

          <NotificationCenter isCurrent={place === 'notifications'} />
        </div>
      </div>
      <HostReachabilityLine />
    </>
  );
};
