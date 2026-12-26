import { eraseMailData as eraseStoredMailData, listMailAccounts } from '@goodboy/db';
import { mailCommands } from '../../../features/mail/mailCommands';
import { tauriDatabase } from '../../../shared/lib/db';
import {
  commitAfterConfirm,
  type CommitResult,
} from '../../runtime/state-writes/commitAfterConfirm';
import type { SliceDeps } from '../../slice-types';
import { mailWrites } from './mailWrites';
import { mailInitialState } from './state';

export const eraseMailData = ({ set, get }: SliceDeps) => {
  return (): Promise<CommitResult<void>> =>
    mailWrites.queue.run({
      key: mailWrites.accountsKey,
      task: () =>
        commitAfterConfirm({
          get,
          failureTitle: "Couldn't erase your mail data",
          target: {},
          step: async () => {
            for (const account of await listMailAccounts({ db: tauriDatabase })) {
              await mailCommands.forget({ accountId: account.id });
            }
            await mailCommands.forgetLogos();
            await eraseStoredMailData({ db: tauriDatabase });
          },
          commit: () => {
            mailWrites.loads.cancel({ key: mailWrites.accountsKey });
            mailWrites.loads.cancel({ key: mailWrites.marksKey });
            mailWrites.loads.cancel({ key: mailWrites.hidesKey });
            set({ ...mailInitialState, mailAccounts: [] });
          },
        }),
    });
};
