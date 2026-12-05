import { useCallback, useEffect, useState } from 'react';
import type { Project } from '@goodboy/types';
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
  readonly reload: () => Promise<void>;
};

export const useRepoTrustRows = ({ projects }: Params): Result => {
  const [rows, setRows] = useState<ReadonlyArray<RepoTrustRowData>>([]);
  const [isLoading, setIsLoading] = useState(true);

  const reload = useCallback(async () => {
    const inspected = await Promise.all(
      projects.map((project) =>
        inspectRepoTrust({ path: project.rootPath }).then(
          (inspection): ReadonlyArray<RepoTrustRowData> =>
            inspection.state === 'none' ? [] : [{ project, inspection }],
          (): ReadonlyArray<RepoTrustRowData> => [],
        ),
      ),
    );
    setRows(inspected.flat());
    setIsLoading(false);
  }, [projects]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { rows, isLoading, reload };
};
