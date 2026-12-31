import type { SessionChanges } from '../mount/placePorts';

const LISTED_FILES = 100;

type Params = Readonly<{
  name: string;
  changes: SessionChanges;
}>;

export const changedInFolderOf = ({ name, changes }: Params): string => {
  if (changes.kind === 'unread') {
    return `CHANGED FILES: the list of files this session changed in ${name} could not be read. Read the files the task names.`;
  }
  if (changes.files.length === 0) {
    return `CHANGED FILES: this session changed no file in ${name}.`;
  }
  const listed = changes.files
    .slice(0, LISTED_FILES)
    .map(({ path, change }) => `- ${path} (${change})`)
    .join('\n');
  const rest = changes.files.length - LISTED_FILES;
  return `CHANGED FILES in ${name} in this session:\n${listed}${rest > 0 ? `\n- and ${rest} more` : ''}`;
};
