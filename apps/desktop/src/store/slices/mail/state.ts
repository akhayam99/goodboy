import type { MailWorkspaceAccount } from '@goodboy/db';
import type { MailCheck } from '../../../features/mail/work/mailWorkTypes';
import type { MailAccount, MailHide, MailList, MailMark, WorkspaceId } from '@goodboy/types';

export type MailInbox = Readonly<{
  list: MailList | null;
  readAt: number | null;
  error: string | null;
}>;

export type MailState = {
  readonly mailAccounts: ReadonlyArray<MailAccount> | null;
  readonly mailWorkspaceAccounts: ReadonlyArray<MailWorkspaceAccount>;
  readonly mailInboxes: Readonly<Partial<Record<WorkspaceId, MailInbox>>>;
  readonly mailMarks: ReadonlyArray<MailMark>;
  readonly mailHides: ReadonlyArray<MailHide>;
  readonly mailError: string | null;
  readonly mailWaiting: Readonly<Partial<Record<WorkspaceId, number>>>;
  readonly mailChecks: Readonly<Record<string, MailCheck>>;
};

export const mailInitialState: MailState = {
  mailAccounts: null,
  mailWorkspaceAccounts: [],
  mailInboxes: {},
  mailMarks: [],
  mailHides: [],
  mailError: null,
  mailWaiting: {},
  mailChecks: {},
};
