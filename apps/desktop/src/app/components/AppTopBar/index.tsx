import { NotificationCenter } from '../../../features/notifications/components/NotificationCenter';
import { SessionsPopover } from '../../../features/workspace/components/SessionsPopover';
import { RepoEntry } from '../../../features/workspace/components/RepoEntry';
import { FolderGitWatch } from '../../../features/workspace/components/FolderGitWatch';
import { useCurrentWorkspace } from '../../../store';
import type { RunningScript } from '../../../features/scripts/hooks/useRunningScripts';
import { useColumnPlace } from '../../hooks/useColumnPlace';
import { CommandCenter } from './CommandCenter';
import { HostReachabilityLine } from './HostReachabilityLine';
import { NeedsYouFeedback } from './NeedsYouFeedback';
import { NowChip } from './NowChip';
import { NavCluster } from './NavCluster';
import { PenButton } from './PenButton';
import { TranscribeControls } from './TranscribeControls';

type Props = {
  readonly onOpenScript: (run: RunningScript) => void;
};

export const AppTopBar = ({ onOpenScript }: Props) => {
  const workspace = useCurrentWorkspace();
  const place = useColumnPlace();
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

          <TranscribeControls />

          <NowChip onOpenScript={onOpenScript} />

          <NotificationCenter isCurrent={place === 'notifications'} />
        </div>
      </div>
      <HostReachabilityLine />
    </>
  );
};
