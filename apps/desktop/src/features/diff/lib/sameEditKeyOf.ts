import type { FileDiff } from '@goodboy/types';

type Params = {
  readonly file: FileDiff;
};

export const sameEditKeyOf = ({ file }: Params): string | null => {
  const changed = file.hunks.flatMap((hunk) =>
    hunk.lines.flatMap((line) =>
      line.kind === 'context' ? [] : [`${line.kind}${line.text.trimStart()}`],
    ),
  );
  return changed.length === 0 ? null : changed.join('\n');
};
