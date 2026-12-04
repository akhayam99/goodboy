const HEADER = 'diff --git ';
const HUNK = '@@';

type CountParams = {
  readonly patch: string;
};

export const changedLinesOfPatch = ({ patch }: CountParams): number => {
  let count = 0;
  let isInHunk = false;
  for (const line of patch.split('\n')) {
    if (line.startsWith(HEADER)) {
      isInHunk = false;
      continue;
    }
    if (line.startsWith(HUNK)) {
      isInHunk = true;
      continue;
    }
    if (isInHunk && (line.startsWith('+') || line.startsWith('-'))) {
      count += 1;
    }
  }
  return count;
};
