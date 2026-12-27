import type { Project } from '@goodboy/types';
import { starredProjectsFirst } from '../../utils/starredProjectsFirst';

type ProjectParams = {
  readonly project: Project;
};

export type ProjectRankOf = (params: ProjectParams) => number | null;

type Params = {
  readonly projects: ReadonlyArray<Project>;
  readonly rankOf?: ProjectRankOf;
};

export type ProjectGroups = {
  readonly starred: ReadonlyArray<Project>;
  readonly all: ReadonlyArray<Project>;
  readonly isAllFirst: boolean;
};

const noRankOf: ProjectRankOf = () => null;

export const groupProjects = ({ projects, rankOf = noRankOf }: Params): ProjectGroups => {
  const placeOf = ({ project }: ProjectParams): number =>
    rankOf({ project }) ?? Number.MAX_SAFE_INTEGER;
  const ordered = [...starredProjectsFirst({ projects, inside: 'name' })].sort(
    (first, second) => placeOf({ project: first }) - placeOf({ project: second }),
  );
  const starred = ordered.filter((project) => project.starredAt !== undefined);
  const all = ordered.filter((project) => project.starredAt === undefined);
  const [firstStarred] = starred;
  const [firstOther] = all;
  const isAllFirst =
    firstStarred !== undefined &&
    firstOther !== undefined &&
    placeOf({ project: firstOther }) < placeOf({ project: firstStarred });
  return { starred, all, isAllFirst };
};
