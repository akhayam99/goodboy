import type { Project, ProjectId, WorkspaceId } from '@goodboy/types';
import {
  pullBaseInRepos,
  type PullOutcome,
} from '../../../features/workspace/pullBase/pullBaseInRepos';
import { announceRepoPull } from '../../../shared/lib/dataChanged/announceRepoPull';
import { busyLineOf } from '../folder-writes/folderBusyError';
import { checkoutWriterOf } from './checkoutWriterOf';
import { markRepoPull } from './markRepoPull';
import { readRepoDivergence } from './readRepoDivergence';
import type { RepoPull } from './state';
import { workspaceReposOf } from './workspaceReposOf';
import type { GetFn, SetFn } from './types';

type Input = {
  readonly workspaceId: WorkspaceId;
  readonly projectIds: ReadonlyArray<ProjectId>;
};

type ProjectParams = {
  readonly project: Project;
};

type OutcomeParams = {
  readonly outcome: PullOutcome;
};

type SettleParams = ProjectParams &
  OutcomeParams & {
    readonly behind: number;
  };

export const pullRepoBases = (set: SetFn, get: GetFn) => {
  const settle = async ({ project, outcome, behind }: SettleParams): Promise<void> => {
    const refusal: RepoPull | null =
      outcome.kind === 'updated'
        ? null
        : {
            kind: 'refused',
            behind,
            reason: outcome.reason,
            gitWords: outcome.gitWords,
            isPassing: outcome.isPassing,
          };
    if (refusal !== null) {
      markRepoPull({ set, projectId: project.id, pull: refusal });
    }
    await readRepoDivergence({ set, get, project, maxAgeMs: 0 });
    if (refusal === null) {
      markRepoPull({ set, projectId: project.id, pull: null });
    }
    if (get().repoPull[project.id]?.kind !== 'pulling') {
      announceRepoPull({ projectId: project.id, pull: refusal });
    }
  };
  const busyOutcomeOf = ({ project }: ProjectParams): PullOutcome | null => {
    const writer = checkoutWriterOf({ state: get(), project });
    if (writer === null) {
      return null;
    }
    return {
      kind: 'skipped',
      projectId: project.id,
      name: project.name,
      reason: busyLineOf({ writer }),
      gitWords: null,
      isPassing: true,
    };
  };
  return async ({ workspaceId, projectIds }: Input): Promise<ReadonlyArray<PullOutcome>> => {
    const projects = workspaceReposOf({ projects: get().projects, workspaceId }).filter(
      (project) =>
        projectIds.includes(project.id) && get().repoPull[project.id]?.kind !== 'pulling',
    );
    if (projects.length === 0) {
      return [];
    }
    const started = new Map(
      projects.map((project) => [
        project.id,
        { project, behind: get().repoDivergence[project.id]?.behind ?? 0 },
      ]),
    );
    const onOutcome = ({ outcome }: OutcomeParams): void => {
      const start = started.get(outcome.projectId);
      if (start !== undefined) {
        void settle({ ...start, outcome });
      }
    };
    const busy = projects.flatMap((project) => busyOutcomeOf({ project }) ?? []);
    const free = projects.filter(({ id }) => busy.every(({ projectId }) => projectId !== id));
    for (const { id } of free) {
      const pull: RepoPull = { kind: 'pulling', behind: started.get(id)?.behind ?? 0 };
      markRepoPull({ set, projectId: id, pull });
      announceRepoPull({ projectId: id, pull });
    }
    for (const outcome of busy) {
      onOutcome({ outcome });
    }
    const outcomes = [...busy, ...(await pullBaseInRepos({ projects: free, onOutcome }))];
    return projects.flatMap(({ id }) => outcomes.find(({ projectId }) => projectId === id) ?? []);
  };
};
