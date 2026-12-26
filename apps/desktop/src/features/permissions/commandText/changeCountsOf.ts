import { editChangesOf } from './editChangesOf';

type Params = {
  readonly toolName: string;
  readonly input: unknown;
};

type ValueParams = {
  readonly value: unknown;
};

export type ChangeCounts = Readonly<{
  added: number;
  removed: number;
}>;

const hasEveryMatch = ({ value }: ValueParams): boolean =>
  Reflect.get(Object(value), 'replace_all') === true;

export const changeCountsOf = ({ toolName, input }: Params): ChangeCounts | null => {
  const edits: unknown = Reflect.get(Object(input), 'edits');
  const parts: ReadonlyArray<unknown> = Array.isArray(edits) ? edits : [input];
  if (toolName === 'Write' || parts.some((value) => hasEveryMatch({ value }))) {
    return null;
  }
  const change = editChangesOf({ toolName, input });
  if (change === null) {
    return null;
  }
  return {
    added: change.lines.filter((line) => line.kind === 'add').length,
    removed: change.lines.filter((line) => line.kind === 'del').length,
  };
};
