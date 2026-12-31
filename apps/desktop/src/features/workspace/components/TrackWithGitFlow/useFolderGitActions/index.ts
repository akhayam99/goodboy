import { useState } from 'react';
import { formatError } from '@goodboy/ui';
import type { FolderGitProbe, Project } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { READ_FAILED } from '../../../../../store/slices/notifications/errorRecovery';
import { folderGitActionsOf, type FolderGitAction } from '../folderGitActionsOf';
import { folderGitRowOf, type FolderGitRow } from '../folderGitRowOf';

export type FolderGitPanel = 'track' | 'publish' | 'tracked';

type Params = {
  readonly project: Project;
  readonly isTrackInitiallyOpen?: boolean;
};

type StartParams = {
  readonly action: FolderGitAction;
};

export type FolderGitActions = {
  readonly probe: FolderGitProbe | null;
  readonly row: FolderGitRow;
  readonly actions: ReadonlyArray<FolderGitAction>;
  readonly panel: FolderGitPanel | null;
  readonly busy: FolderGitAction | null;
  readonly error: string | null;
  readonly start: (params: StartParams) => void;
  readonly close: () => void;
  readonly settleTracked: () => void;
};

export const useFolderGitActions = ({
  project,
  isTrackInitiallyOpen = false,
}: Params): FolderGitActions => {
  const projectId = project.id;
  const probe = useAppStore((state) => state.folderGit[projectId] ?? null);
  const notice = useAppStore((state) => state.folderGitNotice[projectId] ?? null);
  const choice = useAppStore((state) => state.folderGitChoice[projectId] ?? null);
  const purpose = useAppStore((state) => state.folderPurpose[projectId] ?? null);
  const isFirstLap = useAppStore((state) => {
    const stage = state.bootstrapPhase[projectId]?.stage;
    return stage === 'first-lap' || stage === 'moving';
  });
  const probeFolderGit = useAppStore((state) => state.probeFolderGit);
  const switchFolderToRepo = useAppStore((state) => state.switchFolderToRepo);
  const workOnBranches = useAppStore((state) => state.workOnBranches);
  const keepFolderInPlace = useAppStore((state) => state.keepFolderInPlace);
  const reportError = useAppStore((state) => state.reportError);
  const [panel, setPanel] = useState<FolderGitPanel | null>(isTrackInitiallyOpen ? 'track' : null);
  const [busy, setBusy] = useState<FolderGitAction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const row = folderGitRowOf({ project, purpose, probe, choice, notice, isFirstLap });
  const actions = notice !== null && row === 'inside' ? [] : folderGitActionsOf({ row, probe });

  const run = async ({ action }: StartParams): Promise<void> => {
    const task = {
      branches: workOnBranches,
      keep: keepFolderInPlace,
      'use-repository': switchFolderToRepo,
    } as const;
    if (action === 'track' || action === 'publish') {
      setPanel(action);
      return;
    }
    setBusy(action);
    try {
      await task[action]({ projectId });
    } catch (cause) {
      setError(formatError(cause));
    } finally {
      setBusy(null);
    }
  };

  return {
    probe,
    row,
    actions,
    panel: panel === 'track' && !actions.includes('track') ? null : panel,
    busy,
    error,
    start: ({ action }) => {
      setError(null);
      setPanel(null);
      void run({ action });
    },
    close: () => setPanel(null),
    settleTracked: () => {
      setPanel('tracked');
      void probeFolderGit({ projectId }).catch((cause: unknown) =>
        reportError({
          recovery: READ_FAILED,
          title: `Couldn't check git in ${project.name}`,
          error: cause,
          severity: 'warning',
        }),
      );
    },
  };
};
