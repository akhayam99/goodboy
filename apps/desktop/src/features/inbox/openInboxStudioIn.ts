import type { WorkspaceId } from '@goodboy/types';
import type { InboxStudioFocus } from '../../store/slices/navigation/studio';
import type { GetFn } from '../../store/slice-types';
import { CHECK_STATE } from '../../store/slices/notifications/errorRecovery';

type Params = {
  readonly get: GetFn;
  readonly focus: Partial<InboxStudioFocus>;
  readonly workspaceId?: WorkspaceId | null;
};

const studioOf = ({ focus }: Pick<Params, 'focus'>) => ({
  kind: 'inbox' as const,
  focus: {
    provider: focus.provider ?? null,
    kind: focus.kind ?? null,
    recordKey: focus.recordKey ?? null,
    sessionId: focus.sessionId ?? null,
  },
});

export const openInboxStudioIn = ({ get, focus, workspaceId = null }: Params): void => {
  const store = get();
  const studio = studioOf({ focus });
  if (workspaceId === null || workspaceId === store.currentWorkspaceId) {
    store.navigate({ studio });
    return;
  }
  store.closeStudio();
  const workspace = store.workspaces.find((candidate) => candidate.id === workspaceId);
  void store
    .openWorkspace({ id: workspaceId, title: workspace?.name ?? '', onRunning: 'new-window' })
    .then(
      () => {
        const next = get();
        if (next.currentWorkspaceId === workspaceId) {
          next.navigate({ studio });
        }
      },
      (error: unknown) =>
        get().reportError({
          recovery: CHECK_STATE,
          title: "Couldn't open this workspace",
          error,
        }),
    );
};
