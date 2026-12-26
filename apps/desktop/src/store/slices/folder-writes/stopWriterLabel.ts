import type { FolderWriter } from './folderWriter';
import { NAMES } from '../../../shared/utils/names';

type Params = {
  readonly writer: FolderWriter;
};

export const stopWriterLabel = ({ writer }: Params): string => `${NAMES.stop} ${writer.name}`;
