import type { Project, WorkspaceId } from '@goodboy/types';
import { relativePathOf } from '../../../shared/utils/nativePath/relativePathOf';
import { codeFactLineOf } from '../../mail/work/codeFactLineOf';
import type { BugFinding, LineChange, NamedPlace } from './bugLookTypes';
import { foundPlacesOf, type FoundPlace } from './foundPlacesOf';
import { readCodePlaces } from './readCodePlaces';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly projects: ReadonlyArray<Project>;
  readonly places: ReadonlyArray<NamedPlace>;
  readonly opened: ReadonlyArray<string>;
};

type ChangeParams = { readonly change: LineChange | null };

type OpenedParams = Pick<Params, 'projects' | 'opened'>;

const MAX_SUBJECT = 120;
const MAX_NAME = 80;
const MAX_OTHERS = 14;

const changeOf = ({ change }: ChangeParams): LineChange | null =>
  change?.kind === 'committed'
    ? {
        ...change,
        author: codeFactLineOf({ text: change.author, max: MAX_NAME }),
        subject: codeFactLineOf({ text: change.subject, max: MAX_SUBJECT }),
      }
    : change;

const openedFilesOf = ({ projects, opened }: OpenedParams): ReadonlyArray<FoundPlace> =>
  projects.flatMap((project) => {
    const [path] = opened.flatMap(
      (file) => relativePathOf({ path: file, root: project.rootPath }) ?? [],
    );
    return path === undefined || path === '' ? [] : [{ project, path, line: null }];
  });

export const bugPlacesOf = async ({
  workspaceId,
  projects,
  places,
  opened,
}: Params): Promise<Pick<BugFinding, 'places' | 'branches'>> => {
  const found = await foundPlacesOf({ workspaceId, projects, places, opened });
  const others = openedFilesOf({
    projects: projects.filter(({ id }) => !found.some(({ project }) => project.id === id)),
    opened,
  }).slice(0, MAX_OTHERS);
  const asked = [...found, ...others];
  const reads = await readCodePlaces({
    workspaceId,
    places: asked.map(({ project, path, line }) => ({ projectId: project.id, path, line })),
    isChangeRead: true,
  });
  const branches = new Map(
    asked.flatMap(({ project }, index) => {
      const branch = reads[index]?.branch ?? null;
      return branch === null
        ? []
        : [
            [
              project.id,
              { project: project.name, branch: codeFactLineOf({ text: branch, max: MAX_NAME }) },
            ] as const,
          ];
    }),
  );
  return {
    places: found.flatMap(({ project, path, line }, index) => {
      const read = reads[index];
      return read?.isThere === true
        ? [
            {
              project: project.name,
              root: project.rootPath,
              path,
              line,
              change: changeOf({ change: read.change }),
            },
          ]
        : [];
    }),
    branches: [...branches.values()],
  };
};
