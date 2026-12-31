import type { WorkspaceId } from '@goodboy/types';
import { projectsReadOf } from './projectsReadOf';
import type { LookSource } from './threadLookTypes';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly paths: ReadonlyArray<string>;
  readonly unnamed?: string;
};

const YOUR_CODE = 'your code';

export const codeSourcesOf = ({
  workspaceId,
  paths,
  unnamed = YOUR_CODE,
}: Params): ReadonlyArray<LookSource> => {
  const names = projectsReadOf({ workspaceId, paths });
  return (names.length === 0 ? [unnamed] : names).map((label) => ({
    key: `code:${label}`,
    label,
    read: 'whole',
    place: null,
    replaces: [],
  }));
};
