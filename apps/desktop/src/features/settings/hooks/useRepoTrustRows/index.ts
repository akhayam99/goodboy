import { useCallback, useEffect, useState } from 'react';
import type { Project } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { createLatestOnly } from '../../../../store/runtime/state-writes/latestOnly';
import { inspectRepoTrust } from '../../../repoTrust/inspectRepoTrust';
import type { RepoInspection } from '../../../repoTrust/types';

export type RepoTrustRowData = {
  readonly project: Project;
  readonly inspection: RepoInspection;
};

type Params = {
  readonly projects: ReadonlyArray<Project>;
};

type Result = {
  readonly rows: ReadonlyArray<RepoTrustRowData>;
  readonly isLoading: boolean;
  readonly error: string | null;
  readonly reload: () => Promise<void>;
};

type Loaded = {
  readonly projects: ReadonlyArray<Project>;
  readonly rows: ReadonlyArray<RepoTrustRowData>;
  readonly error: string | null;
};

const READ_KEY = 'repo-trust-rows';

type SettledParams = {
  readonly settled: ReadonlyArray<PromiseSettledResult<RepoTrustRowData>>;
};

const trustRowsOf = ({ settled }: SettledParams): ReadonlyArray<RepoTrustRowData> =>
  settled.flatMap((result) =>
    result.status === 'fulfilled' && result.value.inspection.state !== 'none' ? [result.value] : [],
  );

export const useRepoTrustRows = ({ projects }: Params): Result => {
  const [latest] = useState(createLatestOnly);
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  const reload = useCallback(async () => {
    const claimed = latest.claim({ key: READ_KEY });
    const settled = await Promise.allSettled(
      projects.map((project) =>
        inspectRepoTrust({ path: project.rootPath }).then((inspection): RepoTrustRowData => ({
          project,
          inspection,
        })),
      ),
    );
    if (!claimed.isCurrent()) {
      return;
    }
    const failure = settled.find((result) => result.status === 'rejected');
    if (failure !== undefined) {
      setLoaded((previous) => ({
        projects,
        rows: previous?.projects === projects ? previous.rows : [],
        error: formatError(failure.reason),
      }));
      return;
    }
    setLoaded({ projects, rows: trustRowsOf({ settled }), error: null });
  }, [latest, projects]);

  useEffect(() => {
    void reload();
    return () => latest.cancel({ key: READ_KEY });
  }, [latest, reload]);

  const isCurrentScope = loaded !== null && loaded.projects === projects;
  return {
    rows: isCurrentScope ? loaded.rows : [],
    isLoading: !isCurrentScope,
    error: isCurrentScope ? loaded.error : null,
    reload,
  };
};
