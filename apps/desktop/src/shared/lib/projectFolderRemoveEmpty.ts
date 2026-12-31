import { invokeCommand } from './invokeCommand';

type Params = {
  readonly path: string;
};

export const projectFolderRemoveEmpty = ({ path }: Params): Promise<void> =>
  invokeCommand<void>('project_folder_remove_empty', { path });
