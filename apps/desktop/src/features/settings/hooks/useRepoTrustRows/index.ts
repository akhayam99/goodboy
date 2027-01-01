import { useCallback, useEffect, useState } from 'react';
import type { Project } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { createLatestOnly } from '../../../../store/runtime/state-writes/latestOnly';
import { listOpenFolders } from '../../../repoTrust/listOpenFolders';
import { inspectRepoTrust } from '../../../repoTrust/inspectRepoTrust';
import type { RepoInspection } from '../../../repoTrust/types';

export type RepoTrustRowData = {
  readonly project: Project;
  readonly path: string;
  readonly branch: string | null;
  readonly inspection: RepoInspection;
};

type Place = Omit<RepoTrustRowData, 'inspection'>;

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
  settled
    .flatMap((result) => (result.status === 'fulfilled' ? [result.value] : []))
    .reduce<ReadonlyArray<RepoTrustRowData>>((kept, row) => {
      const { state, digest } = row.inspection;
      const isShown = kept.some(
        (other) => other.project.id === row.project.id && other.inspection.digest === digest,
      );
      const isSettled = state === 'trusted' || state === 'fork';
      return state === 'none' || (row.branch !== null && (isSettled || isShown))
        ? kept
        : [...kept, row];
    }, []);

const trustPlacesOf = async ({ projects }: Params): Promise<ReadonlyArray<Place>> => {
  const open = await listOpenFolders();
  const projectOf = new Map(projects.map((project) => [project.id, project]));
  const folders = open.flatMap(({ projectId, worktreePath, branch }) => {
    const project = projectId === null ? undefined : projectOf.get(projectId);
    return project === undefined || project.rootPath === worktreePath
      ? []
      : [{ project, path: worktreePath, branch }];
  });
  return [
    ...projects.map((project) => ({ project, path: project.rootPath, branch: null })),
    ...folders,
  ];
};

export const useRepoTrustRows = ({ projects }: Params): Result => {
  const [latest] = useState(createLatestOnly);
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  const reload = useCallback(async () => {
    const claimed = latest.claim({ key: READ_KEY });
    const settled: SettledParams['settled'] = await trustPlacesOf({ projects }).then(
      (places) =>
        Promise.allSettled(
          places.map(async (place): Promise<RepoTrustRowData> => ({
            ...place,
            inspection: await inspectRepoTrust({ path: place.path }),
          })),
        ),
      (reason: unknown): ReadonlyArray<PromiseSettledResult<RepoTrustRowData>> => [
        { status: 'rejected', reason },
      ],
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
