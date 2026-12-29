import { useShallow } from 'zustand/react/shallow';
import type { Project, ProjectId, WorkspaceId } from '@goodboy/types';
import { useShowToast } from '../../../../shared/components/Toast/useShowToast';
import { starredProjectsFirst } from '../../../../shared/utils/starredProjectsFirst';
import { useAppStore } from '../../../../store';
import { repoAttentionRankOf } from '../../components/RepoStatus/repoAttentionRankOf';
import {
  repoEntryFactsOf,
  type RepoEntryFacts,
} from '../../components/RepoStatus/repoEntryFactsOf';
import { repoRowFactsOf, type RepoRowFacts } from '../../components/RepoStatus/repoRowFactsOf';
import { isRepoBehind } from '../../components/RepoStatus/isRepoBehind';
import { pullBaseSummary } from '../../pullBase/pullBaseSummary';
import { reportPullFailures } from '../../pullBase/reportPullFailures';
import { settlePullFailures } from '../../pullBase/settlePullFailures';
import { useRepoEntries } from '../useRepoEntries';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly isWatched?: () => boolean;
};

type PullParams = {
  readonly projectIds: ReadonlyArray<ProjectId>;
};

export type RepoStatusRow = {
  readonly base: string | null;
  readonly facts: RepoRowFacts;
  readonly rank: number | null;
};

export type RepoStatus = {
  readonly rows: ReadonlyMap<ProjectId, RepoStatusRow>;
  readonly behind: RepoEntryFacts;
  readonly behindProjects: ReadonlyArray<Project>;
  readonly pullable: ReadonlyArray<Project>;
  readonly pullingCount: number;
  readonly refusedCount: number;
  readonly isChecking: boolean;
  readonly checkedAt: number | undefined;
  readonly recheck: () => void;
  readonly pull: (params: PullParams) => Promise<void>;
};

export const useRepoStatus = ({ workspaceId, isWatched }: Params): RepoStatus => {
  const entries = useRepoEntries({ workspaceId });
  const pulls = useAppStore(
    useShallow((state) => entries.map(({ project }) => state.repoPull[project.id])),
  );
  const isChecking = useAppStore((state) => state.repoCheckInFlight[workspaceId] === true);
  const checkedAt = useAppStore((state) => state.repoCheckedAt[workspaceId]);
  const checkRepoDivergence = useAppStore((state) => state.checkRepoDivergence);
  const pullRepoBases = useAppStore((state) => state.pullRepoBases);
  const showToast = useShowToast();
  const pulledEntries = entries.map((entry, index) => ({ ...entry, pull: pulls[index] }));
  const rows = new Map(
    pulledEntries.map(({ project, report, pull: mark }): readonly [ProjectId, RepoStatusRow] => [
      project.id,
      {
        base: report?.base ?? project.baseBranch ?? null,
        facts: repoRowFactsOf({ report, pull: mark }),
        rank: repoAttentionRankOf({ report, pull: mark }),
      },
    ]),
  );

  const facts = [...rows.values()].map((row) => row.facts);

  const pullAndSettle = async ({ projectIds }: PullParams): Promise<boolean> => {
    const outcomes = await pullRepoBases({ workspaceId, projectIds });
    if (outcomes.length === 0) {
      return false;
    }
    const isAllPulled = outcomes.every((outcome) => outcome.kind === 'updated');
    if (isAllPulled) {
      await settlePullFailures({ workspaceId });
    }
    if (isWatched?.() === true) {
      return isAllPulled;
    }
    if (isWatched !== undefined && !isAllPulled) {
      await reportPullFailures({ workspaceId, outcomes, retry: pullAndSettle });
      return false;
    }
    const summary = pullBaseSummary({ outcomes });
    showToast({
      kind: summary.kind,
      title: summary.title,
      message: summary.lines.join('\n'),
      dedupeKey: 'pull-base',
    });
    return isAllPulled;
  };

  return {
    rows,
    behind: repoEntryFactsOf({ entries: pulledEntries }),
    behindProjects: starredProjectsFirst({
      projects: pulledEntries.filter(isRepoBehind).map(({ project }) => project),
      inside: 'name',
    }),
    pullable: entries.flatMap(({ project }) =>
      rows.get(project.id)?.facts.isPullable === true ? [project] : [],
    ),
    pullingCount: facts.filter(({ isPulling }) => isPulling).length,
    refusedCount: facts.filter(({ isRefused }) => isRefused).length,
    isChecking,
    checkedAt,
    recheck: () => void checkRepoDivergence({ workspaceId, maxAgeMs: 0 }),
    pull: async ({ projectIds }) => void (await pullAndSettle({ projectIds })),
  };
};
