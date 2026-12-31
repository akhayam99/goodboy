import { projectIdOfPlace } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';
import { countNoun } from '../../../shared/utils/countNoun';
import { folderChangeKey } from '../../file-versions/folderChangeKey';
import { delegationMountIdOf } from '../delegationMountIdOf';
import { delegationResultOf } from './delegationResultOf';
import { listField, recordField, textField } from './readJson';

export type FolderChanges = Readonly<{
  label: string;
  changeKey: string | null;
}>;

type Params = Readonly<{
  delegation: AutoDelegation;
}>;

export const folderChangesOf = ({ delegation }: Params): FolderChanges | null => {
  const placeId = delegationMountIdOf({ delegation });
  if (placeId === null || projectIdOfPlace({ placeId }) === null) {
    return null;
  }
  const count = delegationResultOf({ result: delegation.result })?.changedFileCount ?? 0;
  if (count === 0) {
    return null;
  }
  const verified = recordField({ source: delegation.result, key: 'verified' });
  const [first] = listField({ source: verified, key: 'changedFiles' });
  const folderPath = textField({ source: delegation.target, key: 'worktreePath' });
  const relativePath = textField({ source: first, key: 'path' });
  const runId = textField({ source: first, key: 'runId' });
  return {
    label: `${countNoun({ count, one: 'file' })} changed`,
    changeKey:
      folderPath === null || relativePath === null || runId === null
        ? null
        : folderChangeKey({ folderPath, runId, relativePath }),
  };
};
