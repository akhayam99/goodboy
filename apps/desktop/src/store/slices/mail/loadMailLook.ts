import type { MailMessage, WorkspaceId } from '@goodboy/types';
import type { MailLookRead } from '../../../features/mail/look/mailLookTypes';
import { mailLookRowsOf } from '../../../features/mail/look/mailLookRowsOf';
import { mailViewNowOf } from '../../../features/mail/look/mailViewNowOf';
import { mailCommands } from '../../../features/mail/mailCommands';
import { mailOpenedLockOf } from '../../../features/mail/view/mailOpenedLockOf';
import { mailOpenedOf } from '../../../features/mail/view/mailOpenedOf';
import { readableMailsOf } from '../../../features/mail/view/readableMailsOf';
import { shownMailOf } from '../../../features/mail/view/shownMailOf';
import type { SliceDeps } from '../../slice-types';
import type { LoadMailLookParams } from './types';

type ReadParams = { readonly mails: ReadonlyArray<MailMessage> };

type KeepParams = {
  readonly workspaceId: WorkspaceId;
  readonly rowHash: string;
  readonly read: MailLookRead;
};

const MAY_HOLD_CODE =
  'It may hold a code or a sign-in link, so no agent reads it. It opens on the Mail page.';
const NOT_READ = "The whole mail can't be read right now. Try again in a minute.";
const NO_BOX = 'Its mailbox is not connected anymore.';

export const loadMailLook = ({ set, get }: SliceDeps) => {
  const readOf = async ({ mails }: ReadParams): Promise<MailLookRead> => {
    const opened = mailOpenedOf({ row: { mails } });
    if (opened === null || readableMailsOf({ mails, sealed: get().mailSealed }).length === 0) {
      return { isOk: false, reason: MAY_HOLD_CODE };
    }
    const account = get().mailAccounts?.find(({ id }) => id === opened.accountId);
    if (account === undefined) {
      return { isOk: false, reason: NO_BOX };
    }
    if (!opened.isTextCut && !opened.hasFormatted) {
      return { isOk: true, mails: readableMailsOf({ mails, sealed: get().mailSealed }) };
    }
    const { box, uid } = opened;
    const whole = await mailCommands.text({ account, box, uid });
    const texts = [whole.text.text, whole.formatted?.text ?? '', whole.undrawn ?? ''];
    const lock = mailOpenedLockOf({ message: opened, texts });
    if (lock !== null) {
      get().sealMail({ message: opened, lock });
      return { isOk: false, reason: MAY_HOLD_CODE };
    }
    const shown = shownMailOf({ message: opened, whole });
    const readable = readableMailsOf({
      mails: mails.map((mail) => (mail === opened ? shown : mail)),
      sealed: get().mailSealed,
    });
    return readable.length === 0
      ? { isOk: false, reason: MAY_HOLD_CODE }
      : { isOk: true, mails: readable };
  };

  const keep = ({ workspaceId, rowHash, read }: KeepParams): void =>
    set((state) => {
      const look = state.mailLooks[workspaceId];
      return look === undefined
        ? {}
        : {
            mailLooks: {
              ...state.mailLooks,
              [workspaceId]: { ...look, reads: { ...look.reads, [rowHash]: read } },
            },
          };
    });

  return async ({ workspaceId, rowHash }: LoadMailLookParams): Promise<void> => {
    if (rowHash === null) {
      const { mailAccounts } = get();
      const view = await mailViewNowOf({ state: get(), workspaceId, now: Date.now() });
      if (view === null || get().mailAccounts !== mailAccounts) {
        return;
      }
      const rows = mailLookRowsOf({ view });
      set((state) => ({
        mailLooks: { ...state.mailLooks, [workspaceId]: { rows, reads: {} } },
      }));
      return;
    }
    const found = get().mailLooks[workspaceId]?.rows.find(({ row }) => row.hash === rowHash);
    if (found === undefined || found.imitation !== null) {
      return;
    }
    let read: MailLookRead;
    try {
      read = await readOf({ mails: found.row.mails });
    } catch {
      read = { isOk: false, reason: NOT_READ };
    }
    keep({ workspaceId, rowHash, read });
  };
};
