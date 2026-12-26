import { dropMailHide } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { mailHideValueOf } from './mailHideValueOf';
import { mailWrites } from './mailWrites';
import { readMailHides } from './readMailHides';
import type { MailHideParams } from './types';

export const unhideMail = ({ set, get }: SliceDeps) => {
  return ({ kind, value }: MailHideParams): Promise<CommitResult<void>> => {
    const hidden = mailHideValueOf({ kind, value });
    return mailWrites.queue.run({
      key: `hide:${kind}:${hidden}`,
      task: async (): Promise<CommitResult<void>> => {
        const result = await commitAfterConfirm({
          get,
          failureTitle: "Couldn't show it again",
          target: {},
          step: () => dropMailHide({ db: tauriDatabase, kind, value: hidden }),
          commit: () => undefined,
        });
        if (result.isOk) {
          await readMailHides({ set, get });
        }
        return result;
      },
    });
  };
};
