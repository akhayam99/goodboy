import { editFieldOf } from './editFieldOf';

type Params = {
  readonly toolName: string;
  readonly input: unknown;
};

const READ_FIELDS: ReadonlyMap<string, string> = new Map([
  ['Read', 'file_path'],
  ['Grep', 'path'],
  ['Glob', 'path'],
]);

export const askedPathOf = ({ toolName, input }: Params): string | null => {
  const field = READ_FIELDS.get(toolName) ?? editFieldOf({ toolName });
  if (field === null || typeof input !== 'object' || input === null) {
    return null;
  }
  const value: unknown = Reflect.get(input, field);
  return typeof value === 'string' ? value : null;
};
