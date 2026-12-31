import type { Project, WorkspaceId } from '@goodboy/types';
import { isAbsolutePath } from '@goodboy/types/helpers';
import { baseNameOf } from '../../../shared/utils/nativePath/baseNameOf';
import { relativePathOf } from '../../../shared/utils/nativePath/relativePathOf';
import type { NamedPlace } from './bugLookTypes';
import { readCodePlaces } from './readCodePlaces';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly projects: ReadonlyArray<Project>;
  readonly places: ReadonlyArray<NamedPlace>;
  readonly opened: ReadonlyArray<string>;
};

export type FoundPlace = NamedPlace & { readonly project: Project };

type LookedParams = {
  readonly place: NamedPlace;
  readonly projects: ReadonlyArray<Project>;
};

type PickParams = {
  readonly named: ReadonlyArray<FoundPlace>;
  readonly bare: ReadonlyArray<FoundPlace>;
  readonly opened: ReadonlyArray<string>;
};

type OnlyParams = { readonly hits: ReadonlyArray<FoundPlace> };

type HitsParams = Pick<Params, 'workspaceId'> & {
  readonly looked: ReadonlyArray<ReadonlyArray<FoundPlace>>;
};

const namedPlacesOf = ({ place, projects }: LookedParams): ReadonlyArray<FoundPlace> => {
  const { path, line } = place;
  if (isAbsolutePath({ path })) {
    return projects
      .flatMap((project) => {
        const inside = relativePathOf({ path, root: project.rootPath }) ?? '';
        return inside === '' ? [] : [{ project, path: inside, line }];
      })
      .sort((one, other) => other.project.rootPath.length - one.project.rootPath.length)
      .slice(0, 1);
  }
  return projects.flatMap((project) => {
    const name = [project.name, baseNameOf({ path: project.rootPath })].find((one) =>
      path.startsWith(`${one}/`),
    );
    return name === undefined ? [] : [{ project, path: path.slice(name.length + 1), line }];
  });
};

const barePlacesOf = ({ place, projects }: LookedParams): ReadonlyArray<FoundPlace> =>
  isAbsolutePath({ path: place.path }) ? [] : projects.map((project) => ({ ...place, project }));

const onlyOf = ({ hits }: OnlyParams): FoundPlace | null =>
  hits.length === 1 ? (hits[0] ?? null) : null;

const chosenPlaceOf = ({ named, bare, opened }: PickParams): FoundPlace | null => {
  const hits = [...named, ...bare];
  const read = hits.filter(({ project, path }) =>
    opened.some((file) => relativePathOf({ path: file, root: project.rootPath }) === path),
  );
  return onlyOf({ hits: read }) ?? onlyOf({ hits: named.length > 0 ? named : bare });
};

const placesThereOf = async ({
  workspaceId,
  looked,
}: HitsParams): Promise<ReadonlyArray<ReadonlyArray<FoundPlace>>> => {
  const asked = looked.flat();
  const reads = await readCodePlaces({
    workspaceId,
    places: asked.map(({ project, path, line }) => ({ projectId: project.id, path, line })),
    isChangeRead: false,
  });
  const there = new Set(asked.filter((_, index) => reads[index]?.isThere === true));
  return looked.map((one) => one.filter((place) => there.has(place)));
};

export const foundPlacesOf = async ({
  workspaceId,
  projects,
  places,
  opened,
}: Params): Promise<ReadonlyArray<FoundPlace>> => {
  const there = await placesThereOf({
    workspaceId,
    looked: [
      ...places.map((place) => namedPlacesOf({ place, projects })),
      ...places.map((place) => barePlacesOf({ place, projects })),
    ],
  });
  const found = places.flatMap(
    (_, at) =>
      chosenPlaceOf({
        named: there[at] ?? [],
        bare: there[at + places.length] ?? [],
        opened,
      }) ?? [],
  );
  return [
    ...new Map(
      found.map((place) => [`${place.project.id}:${place.path}:${place.line}`, place]),
    ).values(),
  ];
};
