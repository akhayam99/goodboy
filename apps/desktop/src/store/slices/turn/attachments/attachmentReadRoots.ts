import type { MessageAttachment } from '@goodboy/types';

type Params = {
  readonly refs: ReadonlyArray<MessageAttachment>;
  readonly workingDir: string;
  readonly isCopiedIntoWorkingDir: boolean;
};

type FolderParams = {
  readonly ref: MessageAttachment;
  readonly dir: string;
};

const folderOf = ({ ref, dir }: FolderParams): string => {
  const slash = ref.relPath.lastIndexOf('/');
  return slash < 0 ? dir : `${dir}/${ref.relPath.slice(0, slash)}`;
};

export const attachmentReadRoots = ({
  refs,
  workingDir,
  isCopiedIntoWorkingDir,
}: Params): ReadonlyArray<string> => {
  if (isCopiedIntoWorkingDir) {
    return [];
  }
  const folders = refs.flatMap((ref) =>
    ref.dir === undefined || ref.dir === workingDir ? [] : [folderOf({ ref, dir: ref.dir })],
  );
  return Array.from(new Set(folders)).filter((folder) => !folder.startsWith(`${workingDir}/`));
};
