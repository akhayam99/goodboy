import type { BugPlace } from './bugLookTypes';

type Params = { readonly place: Pick<BugPlace, 'project' | 'path' | 'line'> };

export const bugPlaceNameOf = ({ place: { project, path, line } }: Params): string =>
  `${project}/${path}${line === null ? '' : `:${line}`}`;
