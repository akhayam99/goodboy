import { putMailMark } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { mailWrites } from './mailWrites';
import { readMailMarks } from './readMailMarks';
import type { MarkMailRowParams } from './types';

export const markMailRow = ({ set, get }: SliceDeps) => {
  return (params: MarkMailRowParams): Promise<CommitResult<void>> => {
    const { rowHash, kind, lastMailAt } = params;
    const until = params.kind === 'later' ? params.until : null;
    return mailWrites.queue.run({
      key: `mark:${rowHash}:${kind}`,
      task: async (): Promise<CommitResult<void>> => {
        const result = await commitAfterConfirm({
          get,
          failureTitle: "Couldn't mark the mail",
          target: {},
          step: () =>
            putMailMark({
              db: tauriDatabase,
              mark: { rowHash, kind, lastMailAt, until, createdAt: Date.now() },
            }),
          commit: () => undefined,
        });
        if (result.isOk) {
          await readMailMarks({ set, get });
        }
        return result;
      },
    });
  };
};
