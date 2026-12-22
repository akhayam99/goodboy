import type { MountId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../index';
import { isRebaseRunningOf } from '../../slices/history/isRebaseRunningOf';
import { resolveMountBaseBranch } from '../../slices/project-mounts/selectors';
import { useNow } from '../../../shared/hooks/useNow';
import { mountGitWorkOf, type MountGitWork } from '../../../features/history/mountGitWorkOf';
import { rebaseJobOf } from '../../../features/history/rebaseJob';

type Params = {
  readonly sessionId: SessionId;
  readonly mountId: MountId | null;
};

const NO_NAME = '';

export const useMountGitWork = ({ sessionId, mountId }: Params): MountGitWork | null => {
  const run = useAppStore((state) =>
    mountId === null ? null : (state.historyRuns[mountId] ?? null),
  );
  const mountName = useAppStore(
    (state) =>
      state.sessionProjectMounts[sessionId]?.find((mount) => mount.mountId === mountId)
        ?.mountName ?? NO_NAME,
  );
  const baseBranch = useAppStore((state) =>
    resolveMountBaseBranch({
      mount:
        state.sessionProjectMounts[sessionId]?.find((mount) => mount.mountId === mountId) ?? null,
      projects: state.projects,
    }),
  );
  const isActive = isRebaseRunningOf({ run });
  const now = useNow(1_000, isActive);
  if (run === null || !isActive) {
    return null;
  }
  const job = rebaseJobOf({
    run,
    projectName: mountName,
    baseBranch: baseBranch ?? 'main',
    commitCount: run.commitCount,
    dirtyCount: null,
  });
  return job === null ? null : mountGitWorkOf({ job, run, now });
};
