import type { SliceDeps } from '../../slice-types';
import { commitMountFiles } from './commitMountFiles';
import { fixCommitWithAgent } from './fixCommitWithAgent';
import { restoreMountFile } from './restoreMountFile';
import type { FolderWritesSlice } from './types';

type FolderWriteActions = Pick<
  FolderWritesSlice,
  'commitMountFiles' | 'fixCommitWithAgent' | 'restoreMountFile'
>;

export const createFolderWriteActions = ({ set, get }: SliceDeps): FolderWriteActions => ({
  commitMountFiles: ({ ...params }) => commitMountFiles({ set, get, ...params }),
  fixCommitWithAgent: ({ ...params }) => fixCommitWithAgent({ get, ...params }),
  restoreMountFile: ({ ...params }) => restoreMountFile({ set, get, ...params }),
});
