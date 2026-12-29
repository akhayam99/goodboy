type Params = {
  readonly toolName: string;
};

const EDIT_FIELDS: ReadonlyMap<string, string> = new Map([
  ['Edit', 'file_path'],
  ['Write', 'file_path'],
  ['MultiEdit', 'file_path'],
  ['NotebookEdit', 'notebook_path'],
]);

export const editFieldOf = ({ toolName }: Params): string | null =>
  EDIT_FIELDS.get(toolName) ?? null;
