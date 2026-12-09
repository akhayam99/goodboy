import { NotificationCenter } from '../../../features/notifications/components/NotificationCenter';
import { SessionsPopover } from '../../../features/workspace/components/SessionsPopover';
import { RepoEntry } from '../../../features/workspace/components/RepoEntry';
import { useCurrentWorkspace } from '../../../store';
import type { RunningScript } from '../../../features/scripts/hooks/useRunningScripts';
import { useColumnPlace } from '../../hooks/useColumnPlace';
import { CommandCenter } from './CommandCenter';
import { HostReachabilityLine } from './HostReachabilityLine';
import { NeedsYouFeedback } from './NeedsYouFeedback';
import { NewSessionButton } from './NewSessionButton';
import { NowChip } from './NowChip';
import { NavCluster } from './NavCluster';
import { PenButton } from './PenButton';

type Props = {
  readonly onOpenScript: (run: RunningScript) => void;
  readonly onToolbarSlot?: (element: HTMLElement | null) => void;
};

export const AppTopBar = ({ onOpenScript, onToolbarSlot }: Props) => {
  const workspace = useCurrentWorkspace();
  const place = useColumnPlace();
  return (
    <>
      <div
        data-tauri-drag-region="deep"
        data-top-bar=""
        className="@container/topbar flex h-10 shrink-0 items-center gap-tight px-2"
      >
        <div className="flex min-w-0 shrink items-center gap-tight pl-(--titlebar-inset)">
          <NavCluster />
          <CommandCenter />
          <PenButton />
          <SessionsPopover />
        </div>

        <div data-tauri-drag-region="deep" className="min-w-0 flex-1 self-stretch" />

        <div className="flex shrink-0 items-center justify-end gap-tight">
          <NeedsYouFeedback />

          {workspace === null || workspace === undefined ? null : (
            <RepoEntry workspaceId={workspace.id} />
          )}

          <NowChip onOpenScript={onOpenScript} />

          <NotificationCenter isCurrent={place === 'notifications'} />

          <div ref={onToolbarSlot} data-header-tools="" className="flex shrink-0 items-center" />

          <NewSessionButton />
        </div>
      </div>
      <HostReachabilityLine />
    </>
  );
};
