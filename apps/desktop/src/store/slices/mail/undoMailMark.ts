import { dropMailMark } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { mailWrites } from './mailWrites';
import { readMailMarks } from './readMailMarks';
import type { UndoMailMarkParams } from './types';

export const undoMailMark = ({ set, get }: SliceDeps) => {
  return ({ rowHash, kind }: UndoMailMarkParams): Promise<CommitResult<void>> =>
    mailWrites.queue.run({
      key: `mark:${rowHash}:${kind}`,
      task: async (): Promise<CommitResult<void>> => {
        const result = await commitAfterConfirm({
          get,
          failureTitle: "Couldn't undo the mark",
          target: {},
          step: () => dropMailMark({ db: tauriDatabase, rowHash, kind }),
          commit: () => undefined,
        });
        if (result.isOk) {
          await readMailMarks({ set, get });
        }
        return result;
      },
    });
};
