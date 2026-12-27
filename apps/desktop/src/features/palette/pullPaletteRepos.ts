import type { Project, WorkspaceId } from '@goodboy/types';
import type { useToast } from '../../shared/components/Toast';
import { countNoun } from '../../shared/utils/countNoun';
import { useAppStore } from '../../store';
import { CHECK_STATE } from '../../store/slices/notifications/errorRecovery';
import { pullBaseSummary } from '../workspace/pullBase/pullBaseSummary';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly projects: ReadonlyArray<Project>;
  readonly showToast: ReturnType<typeof useToast>['showToast'];
};

export const pullPaletteRepos = async ({
  workspaceId,
  projects: repos,
  showToast,
}: Params): Promise<void> => {
  const { pullRepoBases, reportError } = useAppStore.getState();
  showToast({
    kind: 'info',
    title: `Pulling in ${countNoun({ count: repos.length, one: 'repo' })}…`,
    message: repos.map((repo) => repo.name).join(', '),
    dedupeKey: 'pull-base',
  });
  try {
    const outcomes = await pullRepoBases({
      workspaceId,
      projectIds: repos.map((repo) => repo.id),
    });
    if (outcomes.length === 0) {
      return;
    }
    const summary = pullBaseSummary({ outcomes });
    showToast({
      kind: summary.kind,
      title: summary.title,
      message: summary.lines.join('\n'),
      dedupeKey: 'pull-base',
    });
  } catch (error) {
    void reportError({
      recovery: CHECK_STATE,
      title: "Couldn't pull the base branch",
      error,
      workspaceId,
    });
  }
};
