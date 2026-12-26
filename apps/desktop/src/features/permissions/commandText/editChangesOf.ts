import { lineDiff, type LineEdit } from '../../file-versions/lineDiff';

export type ChangedLine = Readonly<{
  kind: LineEdit['kind'];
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
};

type ValueParams = {
  readonly value: unknown;
};

const EVERY_MATCH = 'Replaces every match in the file.';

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
  return { lines: swapOf({ before, after }), note: isEvery === true ? EVERY_MATCH : null };
};

export const editChangesOf = ({ toolName, input }: Params): EditChanges | null => {
  const { file_path: path, ...rest } = fieldsIn({ value: input }) ?? {};
  if (typeof path !== 'string' || path === '') {
    return null;
  }
  if (toolName === 'Write') {
    return typeof rest.content === 'string' && hasOnly({ fields: rest, known: ['content'] })
      ? {
          path,
          lines: changedTextLinesOf({ value: rest.content }).map((text) => ({ kind: 'add', text })),
          note: 'Writes the whole file.',
        }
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
  return known.length === edits.length
    ? {
        path,
        lines: known.flatMap((edit) => edit.lines),
        note: known.find((edit) => edit.note !== null)?.note ?? null,
      }
    : null;
};
