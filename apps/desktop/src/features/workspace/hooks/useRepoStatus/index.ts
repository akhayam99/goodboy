import { useShallow } from 'zustand/react/shallow';
import type { Project, ProjectId, WorkspaceId } from '@goodboy/types';
import { useShowToast } from '../../../../shared/components/Toast/useShowToast';
import { useAppStore } from '../../../../store';
import { repoAttentionRankOf } from '../../components/RepoStatus/repoAttentionRankOf';
import {
  repoEntryFactsOf,
  type RepoEntryFacts,
} from '../../components/RepoStatus/repoEntryFactsOf';
import { repoRowFactsOf, type RepoRowFacts } from '../../components/RepoStatus/repoRowFactsOf';
import { pullBaseSummary } from '../../pullBase/pullBaseSummary';
import { useRepoEntries } from '../useRepoEntries';

type Params = {
  readonly workspaceId: WorkspaceId;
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
  readonly pullable: ReadonlyArray<Project>;
  readonly isChecking: boolean;
  readonly checkedAt: number | undefined;
  readonly recheck: () => void;
  readonly pull: (params: PullParams) => Promise<void>;
};

export const useRepoStatus = ({ workspaceId }: Params): RepoStatus => {
  const entries = useRepoEntries({ workspaceId });
  const pulls = useAppStore(
    useShallow((state) => entries.map(({ project }) => state.repoPull[project.id])),
  );
  const isChecking = useAppStore((state) => state.repoCheckInFlight[workspaceId] === true);
  const checkedAt = useAppStore((state) => state.repoCheckedAt[workspaceId]);
  const checkRepoDivergence = useAppStore((state) => state.checkRepoDivergence);
  const pullRepoBases = useAppStore((state) => state.pullRepoBases);
  const showToast = useShowToast();
  const rows = new Map(
    entries.map(({ project, report }, index): readonly [ProjectId, RepoStatusRow] => [
      project.id,
      {
        base: report?.base ?? project.baseBranch ?? null,
        facts: repoRowFactsOf({ report, pull: pulls[index] }),
        rank: repoAttentionRankOf({ report, pull: pulls[index] }),
      },
    ]),
  );

  const pull = async ({ projectIds }: PullParams): Promise<void> => {
    const outcomes = await pullRepoBases({ workspaceId, projectIds });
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
  };

  return {
    rows,
    behind: repoEntryFactsOf({ entries }),
    pullable: entries.flatMap(({ project }) =>
      rows.get(project.id)?.facts.isPullable === true ? [project] : [],
    ),
    isChecking,
    checkedAt,
    recheck: () => void checkRepoDivergence({ workspaceId, maxAgeMs: 0 }),
    pull,
  };
};
