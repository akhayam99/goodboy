import { useMemo } from 'react';
import type { PortRow } from '@goodboy/core/monitoring';
import { useAppStore } from '../../../../store';
import type { OwnerPresentation } from '../../ownerPresentation';
import { portOwnerPresentation } from '../../portOwnerPresentation';

type Params = {
  readonly row: PortRow;
};

const ownerSessionIdOf = ({ row }: Params): string | null => {
  const owner = row.owner;
  if (owner === null) {
    return null;
  }
  if (owner.kind === 'project' || owner.kind === 'external') {
    return null;
  }
  return owner.sessionId;
};

export const usePortOwnerPresentation = ({ row }: Params): OwnerPresentation | null => {
  const projects = useAppStore((state) => state.projects);
  const sessionId = ownerSessionIdOf({ row });
  const mounts = useAppStore((state) =>
    sessionId === null ? undefined : state.sessionMounts[sessionId],
  );
  return useMemo(
    () =>
      portOwnerPresentation({
        row,
        projects,
        sessionMounts: sessionId === null || mounts === undefined ? {} : { [sessionId]: mounts },
      }),
    [row, projects, sessionId, mounts],
  );
};
