import type { Project } from '@goodboy/types';

type Params = {
  readonly cwd: string | null;
  readonly projects: ReadonlyArray<Project>;
};

type PathParams = {
  readonly path: string;
};

const DRIVE_PATH = /^[a-z]:/i;

const comparablePathOf = ({ path }: PathParams): string => {
  const slashed = path.replaceAll('\\', '/');
  const trimmed = slashed.endsWith('/') ? slashed.slice(0, -1) : slashed;
  return DRIVE_PATH.test(trimmed) ? trimmed.toLowerCase() : trimmed;
};

export const projectForCwd = ({ cwd, projects }: Params): Project | null => {
  if (cwd === null) {
    return null;
  }
  const folder = comparablePathOf({ path: cwd });
  let best: Project | null = null;
  let bestLength = 0;
  for (const project of projects) {
    const root = comparablePathOf({ path: project.rootPath });
    const isInside = root !== '' && (folder === root || folder.startsWith(`${root}/`));
    if (isInside && root.length > bestLength) {
      best = project;
      bestLength = root.length;
    }
  }
  return best;
};
