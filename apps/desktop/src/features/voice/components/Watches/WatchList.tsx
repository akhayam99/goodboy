import type { WorkspaceId } from '@goodboy/types';
import { EmptyLine } from '@goodboy/ui';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../../store';
import { openWatchIdsOf } from '../../watch/openWatchIdsOf';
import { WatchRow } from './WatchRow';

type Props = {
  readonly workspaceId: WorkspaceId | null;
};

export const WatchList = ({ workspaceId }: Props) => {
  const ids = useAppStore(useShallow((state) => openWatchIdsOf({ state, workspaceId })));
  const hasLoaded = useAppStore((state) => state.hasVoiceWatchesLoaded);
  if (!hasLoaded) {
    return null;
  }
  if (ids.length === 0) {
    return <EmptyLine>Nothing is being watched.</EmptyLine>;
  }
  return (
    <ul aria-label="Watching" className="flex min-w-0 flex-col gap-tight">
      {ids.map((id) => (
        <WatchRow key={id} id={id} />
      ))}
    </ul>
  );
};
