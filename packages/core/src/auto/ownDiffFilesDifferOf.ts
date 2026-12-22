import { newPathOf } from './patchPaths';

const HEADER = 'diff --git ';

type PatchParams = {
  readonly patch: string;
};

type LineParams = {
  readonly line: string;
};

const isChangedLine = ({ line }: LineParams): boolean =>
  (line.startsWith('+') && !line.startsWith('+++')) ||
  (line.startsWith('-') && !line.startsWith('---'));

const changesByPathOf = ({ patch }: PatchParams): ReadonlyMap<string, string> => {
  const changes = new Map<string, Array<string>>();
  let current: Array<string> | null = null;
  for (const line of patch.split('\n')) {
    if (line.startsWith(HEADER)) {
      const path = newPathOf({ rest: line.slice(HEADER.length) });
      if (path === null) {
        current = null;
        continue;
      }
      current = changes.get(path) ?? [];
      changes.set(path, current);
      continue;
    }
    if (current !== null && isChangedLine({ line })) {
      current.push(line);
    }
  }
  return new Map([...changes].map(([path, lines]) => [path, lines.join('\n')]));
};

type OwnDiffParams = {
  readonly before: string;
  readonly after: string;
};

export const ownDiffFilesDifferOf = ({ before, after }: OwnDiffParams): number => {
  const was = changesByPathOf({ patch: before });
  const now = changesByPathOf({ patch: after });
  const paths = new Set([...was.keys(), ...now.keys()]);
  let count = 0;
  for (const path of paths) {
    if (was.get(path) !== now.get(path)) {
      count += 1;
    }
  }
  return count;
};
