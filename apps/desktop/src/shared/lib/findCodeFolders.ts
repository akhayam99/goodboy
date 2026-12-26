import type { CodeFolderSearch } from '@goodboy/types';
import { invokeCommand } from './invokeCommand';

export const findCodeFolders = (): Promise<CodeFolderSearch> =>
  invokeCommand<CodeFolderSearch>('find_code_folders');
