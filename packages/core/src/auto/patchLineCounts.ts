import { newPathOf } from './patchPaths';

const HEADER = 'diff --git ';
const HUNK = '@@';

export type PathLineCount = Readonly<{
  added: number;
  removed: number;
  isBinary: boolean;
}>;

type PatchParams = {
  readonly patch: string;
};

export const patchLineCountsOf = ({ patch }: PatchParams): ReadonlyMap<string, PathLineCount> => {
  const counts = new Map<string, PathLineCount>();
  let path: string | null = null;
  let isInHunk = false;
  for (const line of patch.split('\n')) {
    if (line.startsWith(HEADER)) {
      path = newPathOf({ rest: line.slice(HEADER.length) });
      isInHunk = false;
      if (path !== null && path !== '') {
        counts.set(path, { added: 0, removed: 0, isBinary: false });
      }
      continue;
    }
    const current = path === null ? undefined : counts.get(path);
    if (path === null || current === undefined) {
      continue;
    }
    if (line.startsWith('Binary files ') || line.startsWith('GIT binary patch')) {
      counts.set(path, { added: 0, removed: 0, isBinary: true });
      continue;
    }
    if (line.startsWith(HUNK)) {
      isInHunk = true;
      continue;
    }
    if (!isInHunk) {
      continue;
    }
    if (line.startsWith('+')) {
      counts.set(path, { ...current, added: current.added + 1 });
      continue;
    }
    if (line.startsWith('-')) {
      counts.set(path, { ...current, removed: current.removed + 1 });
    }
  }
  return counts;
};
