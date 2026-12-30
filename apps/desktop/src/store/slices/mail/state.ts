import type { MailWorkspaceAccount } from '@goodboy/db';
import type { MailAsk, MailLook } from '../../../features/mail/look/mailLookTypes';
import type { MailLock } from '../../../features/mail/rules/mailRuleTypes';
import type { MailboxKind } from '../../../features/mail/connect/mailboxKind';
import type { MailDesk } from '../../../features/mail/work/mailDeskTypes';
import type { MailChatTurn } from '../../../features/mail/work/mailChatTypes';
import type {
  MailAccount,
  MailAccountId,
  MailHide,
  MailList,
  MailMark,
  WorkspaceId,
} from '@goodboy/types';

export type MailInbox = Readonly<{
  list: MailList | null;
  readAt: number | null;
  error: string | null;
  isStopped: boolean;
}>;

export type MailConnectStep = 'address' | 'server' | 'make' | 'password';

export type MailConnectFailure = Readonly<{
  step: MailConnectStep;
  title: string;
  help: string;
  canRetry: boolean;
  isMacWay: boolean;
}>;

export type MailConnectDraft = Readonly<{
  picked: MailboxKind | null;
  mailbox: MailboxKind | null;
  address: string;
  host: string;
  port: string;
  step: MailConnectStep;
  failure: MailConnectFailure | null;
}>;

export type MailMove = Readonly<{
  accountId: MailAccountId;
  marks: ReadonlyArray<MailMark>;
  times: ReadonlyMap<string, number>;
}>;

export type MailConnected = Readonly<{
  accountId: MailAccountId;
  wasOnMac: boolean;
}>;

export type MailState = {
  readonly mailAccounts: ReadonlyArray<MailAccount> | null;
  readonly mailWorkspaceAccounts: ReadonlyArray<MailWorkspaceAccount>;
  readonly mailWelcomes: Readonly<Partial<Record<WorkspaceId, ReadonlyArray<MailAccountId>>>>;
  readonly mailConnects: Readonly<Partial<Record<WorkspaceId, MailConnectDraft>>>;
  readonly mailConnected: Readonly<Partial<Record<WorkspaceId, MailConnected>>>;
  readonly mailMoves: ReadonlyArray<MailMove>;
  readonly mailInboxes: Readonly<Partial<Record<WorkspaceId, MailInbox>>>;
  readonly mailRefreshing: Readonly<Partial<Record<WorkspaceId, boolean>>>;
  readonly mailSlow: Readonly<Partial<Record<WorkspaceId, boolean>>>;
  readonly mailMarks: ReadonlyArray<MailMark>;
  readonly mailHides: ReadonlyArray<MailHide>;
  readonly mailSealed: Readonly<Partial<Record<string, MailLock>>>;
  readonly mailError: string | null;
  readonly mailChats: Readonly<Partial<Record<string, ReadonlyArray<MailChatTurn>>>>;
  readonly mailDesks: Readonly<Partial<Record<string, MailDesk>>>;
  readonly mailLooks: Readonly<Partial<Record<WorkspaceId, MailLook>>>;
  readonly mailAsks: Readonly<Partial<Record<WorkspaceId, MailAsk>>>;
  readonly mailOnScreen: Readonly<Partial<Record<WorkspaceId, string | null>>>;
};

export const mailInitialState: MailState = {
  mailAccounts: null,
  mailWorkspaceAccounts: [],
  mailWelcomes: {},
  mailConnects: {},
  mailConnected: {},
  mailMoves: [],
  mailInboxes: {},
  mailRefreshing: {},
  mailSlow: {},
  mailMarks: [],
  mailHides: [],
  mailSealed: {},
  mailError: null,
  mailChats: {},
  mailDesks: {},
  mailLooks: {},
  mailAsks: {},
  mailOnScreen: {},
};
