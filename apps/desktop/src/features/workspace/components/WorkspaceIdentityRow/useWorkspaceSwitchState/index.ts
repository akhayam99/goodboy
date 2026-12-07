import type { WorkspaceId } from '@goodboy/types';
import { useAppStore, useWorkspaces } from '../../../../../store';

type WorkspaceSwitchState = {
  readonly switchingToName: string | null;
  readonly failure: string | null;
  readonly retry: () => void;
};

type NameParams = {
  readonly workspaces: ReturnType<typeof useWorkspaces>;
  readonly id: WorkspaceId | null;
};

const nameOf = ({ workspaces, id }: NameParams): string | null => {
  if (id === null) {
    return null;
  }
  return workspaces.find((workspace) => workspace.id === id)?.name ?? null;
};

export const useWorkspaceSwitchState = (): WorkspaceSwitchState => {
  const workspaces = useWorkspaces();
  const switchingToId = useAppStore((s) => s.switchingToWorkspaceId);
  const failedId = useAppStore((s) => s.workspaceSwitchError?.workspaceId ?? null);
  const detailFailedId = useAppStore((s) => s.workspaceDetailError?.workspaceId ?? null);
  const setCurrentWorkspace = useAppStore((s) => s.setCurrentWorkspace);
  const failedName = nameOf({ workspaces, id: failedId });
  const detailFailedName = nameOf({ workspaces, id: detailFailedId });
  if (failedName === null && detailFailedName !== null) {
    return {
      switchingToName: nameOf({ workspaces, id: switchingToId }),
      failure: `Couldn't load the folders and branches of ${detailFailedName}.`,
      retry: () => {
        void setCurrentWorkspace({ id: detailFailedId, isDetailRetry: true });
      },
    };
  }
  return {
    switchingToName: nameOf({ workspaces, id: switchingToId }),
    failure: failedName === null ? null : `Couldn't open ${failedName}.`,
    retry: () => {
      if (failedId !== null) {
        void setCurrentWorkspace({ id: failedId });
      }
    },
  };
};
