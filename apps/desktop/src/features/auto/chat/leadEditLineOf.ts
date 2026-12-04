import type { LeadEditFile } from '@goodboy/types';

type Params = {
  readonly files: ReadonlyArray<LeadEditFile>;
};

export const leadEditLineOf = ({ files }: Params): string => {
  const added = files.reduce((total, file) => total + file.added, 0);
  const removed = files.reduce((total, file) => total + file.removed, 0);
  const only = files[0];
  const subject = files.length === 1 && only !== undefined ? only.path : `${files.length} files`;
  return `${subject} +${added} -${removed}`;
};
