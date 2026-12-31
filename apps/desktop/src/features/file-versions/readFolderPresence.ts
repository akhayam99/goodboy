import { invokeCommand } from '../../shared/lib/invokeCommand';

export type FolderPresence = 'present' | 'missing';

type Params = Readonly<{
  folderPath: string;
}>;

export const readFolderPresence = ({ folderPath }: Params): Promise<FolderPresence> =>
  invokeCommand<FolderPresence>('file_versions_folder_presence', { args: { folderPath } });
