import type { WorkspaceId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { amountLabelOf } from '../view/amountLabelOf';
import { mailAmountOf } from '../view/mailAmountOf';
import type { MailViewRow } from '../view/mailViewTypes';
import { mailWordingOf } from '../view/mailWordingOf';
import { isPrivateMail } from './isPrivateMail';
import { mailFactLineOf } from './mailFactLineOf';
import { MAIL_PRIVATE_LINE } from './MAIL_PRIVATE_LINE';
import type { MailWorkResult } from './mailWorkTypes';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly row: MailViewRow;
  readonly dueAt: number | null;
};

const MAX_NAME = 80;
const MAX_SUBJECT = 100;
const NOTHING_TO_ADD = 'This mail has nothing to add to your list.';
const AHEAD_DAYS = 2;

export const addMailToList = async ({
  workspaceId,
  row,
  dueAt,
}: Params): Promise<MailWorkResult<{ readonly undo: () => Promise<boolean> }>> => {
  if (row.kind === 'private' || row.mails.some((message) => isPrivateMail({ message }))) {
    return { isOk: false, message: MAIL_PRIVATE_LINE };
  }
  const message = row.mails.at(-1);
  if (message === undefined) {
    return { isOk: false, message: NOTHING_TO_ADD };
  }
  const { name, address } = row.sender;
  const amount = mailAmountOf({ text: mailWordingOf({ message }) });
  const what =
    amount === null
      ? mailFactLineOf({ text: message.subject, max: MAX_SUBJECT })
      : amountLabelOf(amount);
  const who = mailFactLineOf({ text: name.trim() === '' ? address : name, max: MAX_NAME });
  const due = dueAt === null ? null : new Date(dueAt);
  due?.setDate(due.getDate() - AHEAD_DAYS);
  const remindAt = due === null ? null : Math.max(due.getTime(), Date.now());
  const saved = await useAppStore.getState().addCaptureEntry({
    workspaceId,
    kind: remindAt === null ? 'todo' : 'reminder',
    text: [who, what].filter((part) => part !== '').join(', '),
    trigger: remindAt === null ? 'none' : 'time',
    dueAt: remindAt,
    target: null,
    meeting: null,
    repoPath: null,
    isUndoable: false,
  });
  if (!saved.isOk) {
    return { isOk: false, message: formatError(saved.error) };
  }
  const entryId = saved.value.id;
  return {
    isOk: true,
    undo: async () => {
      const removed = await useAppStore.getState().deleteCapture({ workspaceId, entryId });
      return removed.isOk;
    },
  };
};
