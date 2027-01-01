import {
  readFolderPresence,
  type FolderPresence,
} from '../../../../features/file-versions/readFolderPresence';

type Params = Readonly<{ folderPath: string }>;

type PlaceDiskState = FolderPresence | 'unchecked';

const UNCHECKED: PlaceDiskState = 'unchecked';

export const placeDiskStateOf = ({ folderPath }: Params): Promise<PlaceDiskState> =>
  readFolderPresence({ folderPath }).then(
    (presence): PlaceDiskState => presence,
    () => UNCHECKED,
  );
