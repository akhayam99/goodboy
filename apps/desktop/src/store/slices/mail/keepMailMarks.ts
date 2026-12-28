import { putMailMark } from '@goodboy/db';
import type { MailMark } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { commitAfterConfirm } from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { mailWrites } from './mailWrites';
import { readMailMarks } from './readMailMarks';

type Params = {
  readonly marks: ReadonlyArray<MailMark>;
};

export const keepMailMarks = ({ set, get }: SliceDeps) => {
  return async ({ marks }: Params): Promise<void> => {
    for (const mark of marks) {
      const { rowHash, kind, createdAt } = mark;
      const isDone = await mailWrites.queue.run({
        key: `mark:${rowHash}:${kind}`,
        task: async (): Promise<boolean> => {
          const isHeld = get().mailMarks.some(
            (held) =>
              held.rowHash === rowHash && held.kind === kind && held.createdAt === createdAt,
          );
          if (!isHeld) {
            return true;
          }
          const saved = await commitAfterConfirm({
            get,
            failureTitle: "Couldn't keep a mark of the moved mailbox",
            target: {},
            step: () => putMailMark({ db: tauriDatabase, mark }),
            commit: () => undefined,
          });
          return saved.isOk;
        },
      });
      if (!isDone) {
        return;
      }
    }
    await readMailMarks({ set, get });
  };
};
