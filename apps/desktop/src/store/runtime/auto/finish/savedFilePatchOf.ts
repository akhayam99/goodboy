import { lineDiff } from '../../../../features/file-versions/lineDiff';

type Params = Readonly<{
  path: string;
  before: string | null;
  after: string | null;
}>;

const LINE_BREAK = /\r?\n/;
const SIGN = { same: ' ', add: '+', del: '-' } as const;

export const savedFilePatchOf = ({ path, before, after }: Params): string => {
  const old = (before ?? '').split(LINE_BREAK);
  const next = (after ?? '').split(LINE_BREAK);
  const lines = lineDiff({ before: old, after: next }).map((edit) => {
    const text = edit.kind === 'add' ? next[edit.newIndex ?? 0] : old[edit.oldIndex ?? 0];
    return `${SIGN[edit.kind]}${text ?? ''}`;
  });
  return [
    `diff --git a/${path} b/${path}`,
    `--- a/${path}`,
    `+++ b/${path}`,
    `@@ -1,${old.length} +1,${next.length} @@`,
    ...lines,
  ].join('\n');
};
