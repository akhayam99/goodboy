import { askedFieldOf } from './askedFieldOf';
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
  return field === null ? null : askedFieldOf({ input, key: field });
};
