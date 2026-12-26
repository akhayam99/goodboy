import { lineDiff, type LineEdit } from '../../file-versions/lineDiff';
import type { PresentText } from '../../worktree/worktreeChangeFacts';

export type ChangedLine = Readonly<{
  kind: LineEdit['kind'] | 'note';
  text: string;
}>;

export type EditChanges = Readonly<{
  path: string;
  lines: ReadonlyArray<ChangedLine>;
  note: string | null;
}>;

type Fields = Readonly<Record<string, unknown>>;

type FieldsParams = {
  readonly fields: Fields;
  readonly known: ReadonlyArray<string>;
};

type SwapParams = {
  readonly before: string;
  readonly after: string;
};

type Params = {
  readonly toolName: string;
  readonly input: unknown;
  readonly present?: PresentText;
};

type WriteParams = {
  readonly content: string;
  readonly present: PresentText;
};

type LinesParams = {
  readonly lines: ReadonlyArray<ChangedLine>;
};

type ValueParams = {
  readonly value: unknown;
};

const EVERY_MATCH = 'Replaces every match in the file.';

const UNREAD: PresentText = { kind: 'unread' };

const AROUND = 3;

const FOLDS_FROM = 3;

const fieldsIn = ({ value }: ValueParams): Fields | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? { ...value } : null;

const hasOnly = ({ fields, known }: FieldsParams): boolean =>
  Object.keys(fields).every((key) => known.includes(key));

const changedTextLinesOf = ({ value }: ValueParams): ReadonlyArray<string> =>
  typeof value !== 'string' || value === '' ? [] : value.split('\n');

const swapOf = ({ before, after }: SwapParams): ReadonlyArray<ChangedLine> => {
  const old = changedTextLinesOf({ value: before });
  const next = changedTextLinesOf({ value: after });
  return lineDiff({ before: old, after: next }).map((edit) => ({
    kind: edit.kind,
    text: (edit.kind === 'del' ? old[edit.oldIndex ?? 0] : next[edit.newIndex ?? 0]) ?? '',
  }));
};

const foldedLinesOf = ({ lines }: LinesParams): ReadonlyArray<ChangedLine> => {
  const isNear = lines.map(() => false);
  lines.forEach((line, index) => {
    if (line.kind !== 'same') {
      isNear.fill(true, Math.max(0, index - AROUND), index + AROUND + 1);
    }
  });
  const folded: ChangedLine[] = [];
  let far: ChangedLine[] = [];
  const flush = (): void => {
    folded.push(
      ...(far.length < FOLDS_FROM
        ? far
        : [{ kind: 'note' as const, text: `${far.length} lines stay the same` }]),
    );
    far = [];
  };
  lines.forEach((line, index) => {
    if (isNear[index] !== true) {
      far.push(line);
      return;
    }
    flush();
    folded.push(line);
  });
  flush();
  return folded;
};

const writtenOf = ({ content, present }: WriteParams): Omit<EditChanges, 'path'> => {
  switch (present.kind) {
    case 'none':
      return { lines: swapOf({ before: '', after: content }), note: 'Writes a new file.' };
    case 'text':
      return {
        lines: foldedLinesOf({ lines: swapOf({ before: present.text, after: content }) }),
        note: 'Writes the whole file.',
      };
    case 'unread':
      return {
        lines: swapOf({ before: '', after: content }),
        note: "Writes the whole file. If there is one already, the lines that go away aren't shown.",
      };
    default: {
      const unreachable: never = present;
      return unreachable;
    }
  }
};

const oneEditOf = ({ value }: ValueParams): Omit<EditChanges, 'path'> | null => {
  const known = ['old_string', 'new_string', 'replace_all'];
  const fields = fieldsIn({ value });
  if (fields === null || !hasOnly({ fields, known })) {
    return null;
  }
  const { old_string: before, new_string: after, replace_all: isEvery } = fields;
  if (typeof before !== 'string' || typeof after !== 'string') {
    return null;
  }
  return {
    lines: foldedLinesOf({ lines: swapOf({ before, after }) }),
    note: isEvery === true ? EVERY_MATCH : null,
  };
};

export const editChangesOf = ({
  toolName,
  input,
  present = UNREAD,
}: Params): EditChanges | null => {
  const { file_path: path, ...rest } = fieldsIn({ value: input }) ?? {};
  if (typeof path !== 'string' || path === '') {
    return null;
  }
  if (toolName === 'Write') {
    return typeof rest.content === 'string' && hasOnly({ fields: rest, known: ['content'] })
      ? { path, ...writtenOf({ content: rest.content, present }) }
      : null;
  }
  if (toolName === 'Edit') {
    const edit = oneEditOf({ value: rest });
    return edit === null ? null : { path, ...edit };
  }
  if (toolName !== 'MultiEdit' || !Array.isArray(rest.edits) || Object.keys(rest).length !== 1) {
    return null;
  }
  const edits = rest.edits.map((value: unknown) => oneEditOf({ value }));
  const known = edits.filter((edit) => edit !== null);
  if (known.length !== edits.length) {
    return null;
  }
  return {
    path,
    lines: known.flatMap((edit, index): ReadonlyArray<ChangedLine> => [
      {
        kind: 'note',
        text: `Change ${index + 1} of ${known.length}${edit.note === null ? '' : ', every match in the file'}`,
      },
      ...edit.lines,
    ]),
    note: null,
  };
};
