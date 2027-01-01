import { folderPlaceIdOf } from '@goodboy/core/auto';
import { brandId, type ProjectId } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import { folderChangeKey } from '../../file-versions/folderChangeKey';
import { aDelegation } from '../testing/autoViewFixtures';
import { folderChangesOf } from './folderChangesOf';

const PLACE_ID = folderPlaceIdOf({
  projectId: brandId<ProjectId>({ value: 'project-harborline' }),
});
const FOLDER = '/work/harborline';

type ChangesParams = Readonly<{
  mountId?: string;
  verified: Readonly<Record<string, unknown>>;
}>;

const changesOf = ({ mountId = PLACE_ID, verified }: ChangesParams) =>
  folderChangesOf({
    delegation: {
      ...aDelegation({
        key: 'one',
        role: 'implementer',
        state: 'settled',
        outcome: 'completed',
        result: { verified: { checks: [], ...verified } },
      }),
      target: { mountId, worktreePath: FOLDER, branch: '' },
    },
  });

const FORM = {
  path: 'src/booking/BookingForm.tsx',
  ownership: 'attempt',
  change: 'added',
  runId: 'run-2',
};

describe('the changes an agent made in a folder', () => {
  it('opens the first file on the turn that changed it last', () => {
    expect(changesOf({ verified: { changedFiles: [FORM] } })).toEqual({
      label: '1 file changed',
      changeKey: folderChangeKey({
        folderPath: FOLDER,
        runId: 'run-2',
        relativePath: FORM.path,
      }),
    });
  });

  it('says every file, also the ones past the end of the list', () => {
    const changedTotals = { files: 212, added: 4, removed: 1 };

    expect(changesOf({ verified: { changedFiles: [FORM], changedTotals } })?.label).toBe(
      '212 files changed',
    );
  });

  it('draws nothing for a branch, and nothing when no file changed', () => {
    expect(changesOf({ mountId: 'mount-ledger', verified: { changedFiles: [FORM] } })).toBeNull();
    expect(changesOf({ verified: { changedFiles: [] } })).toBeNull();
  });
});
