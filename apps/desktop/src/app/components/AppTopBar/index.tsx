import { NotificationCenter } from '../../../features/notifications/components/NotificationCenter';
import type { RunningScript } from '../../../features/scripts/hooks/useRunningScripts';
import { useColumnPlace } from '../../hooks/useColumnPlace';
import { CommandCenter } from './CommandCenter';
import { CompactNewSession } from './CompactNewSession';
import { CompactWorkspace } from './CompactWorkspace';
import { HostReachabilityLine } from './HostReachabilityLine';
import { NeedsYouFeedback } from './NeedsYouFeedback';
import { NowChip } from './NowChip';
import { ProvidersChip } from './ProvidersChip';
import { NavCluster } from './NavCluster';
import { ListenButton } from '../../../features/voice/components/ListenButton';
import { PenButton } from './PenButton';
import { MaterialToggle } from './MaterialToggle';
import { SidebarToggle } from './SidebarToggle';
import { ThemeToggle } from './ThemeToggle';
import { isOffered } from '../../../shared/platform/isOffered';

type Props = {
  readonly onOpenScript: (run: RunningScript) => void;
};

export const AppTopBar = ({ onOpenScript }: Props) => {
  const place = useColumnPlace();
  return (
    <>
      <div
        data-tauri-drag-region="deep"
        data-top-bar=""
        className="@container/topbar grid h-10 shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(max-content,1fr)] items-center gap-tight px-tight"
      >
        <div
          data-tauri-drag-region="deep"
          data-top-bar-zone="start"
          className="flex min-w-0 items-center gap-tight self-stretch pl-(--titlebar-inset)"
        >
          <SidebarToggle />
          <CompactWorkspace />
          <CompactNewSession />
        </div>

        <div data-top-bar-zone="center" className="flex shrink-0 items-center gap-tight">
          <NavCluster />
          <CommandCenter />
          {isOffered({ thing: 'talking' }) ? <ListenButton place="bar" /> : null}
          <PenButton />
        </div>

        <div
          data-tauri-drag-region="deep"
          data-top-bar-zone="end"
          className="flex shrink-0 items-center justify-end gap-tight self-stretch"
        >
          <div data-top-bar-group="status" className="flex shrink-0 items-center gap-tight">
            <NeedsYouFeedback />
            <NowChip onOpenScript={onOpenScript} />
            <ProvidersChip />
          </div>
          <div data-top-bar-group="controls" className="flex shrink-0 items-center gap-1">
            <ThemeToggle />
            <MaterialToggle />
            <NotificationCenter isCurrent={place === 'notifications'} />
          </div>
        </div>
      </div>
      <HostReachabilityLine />
    </>
  );
};
