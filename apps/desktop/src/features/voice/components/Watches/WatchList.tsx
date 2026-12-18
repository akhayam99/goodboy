import type { WorkspaceId } from '@goodboy/types';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../../store';
import { openWatchIdsOf } from '../../watch/openWatchIdsOf';
import { WatchRow } from './WatchRow';

type Props = {
  readonly workspaceId: WorkspaceId | null;
};

export const WatchList = ({ workspaceId }: Props) => {
  const ids = useAppStore(useShallow((state) => openWatchIdsOf({ state, workspaceId })));
  if (ids.length === 0) {
    return <p className="text-meta text-faint-foreground">Nothing is being watched.</p>;
  }
  return (
    <ul aria-label="Watching" className="flex min-w-0 flex-col gap-tight">
      {ids.map((id) => (
        <WatchRow key={id} id={id} />
      ))}
    </ul>
  );
};
