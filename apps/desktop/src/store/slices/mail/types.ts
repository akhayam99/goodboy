import type {
  MailAccount,
  MailAccountId,
  MailConnectRequest,
  MailFailureKind,
  MailHideKind,
  MailMessage,
  MailMarkKind,
  WorkspaceId,
} from '@goodboy/types';
import type { MailLock } from '../../../features/mail/rules/mailRuleTypes';
import type { MailDeskChange } from '../../../features/mail/work/mailDeskTypes';
import type { MailChatTurn } from '../../../features/mail/work/mailChatTypes';

export type LoadMailParams = {
  readonly workspaceId: WorkspaceId;
  readonly canOpenMail: boolean;
  readonly isFresh?: boolean;
  readonly isPressed?: boolean;
};

export type LeaveMailParams = {
  readonly workspaceId: WorkspaceId;
};

export type MailFilling = {
  isAgain: boolean;
  isLeft: boolean;
  canOpenMail: boolean;
  isFresh: boolean;
  isPressed: boolean;
  done: Promise<void>;
};

export type ConnectMailAccountParams = {
  readonly workspaceId: WorkspaceId;
  readonly request: MailConnectRequest;
};

export type MailConnectOutcome =
  | { readonly isOk: true; readonly account: MailAccount }
  | {
      readonly isOk: false;
      readonly kind: MailFailureKind | 'already_connected' | 'not_saved';
      readonly message: string;
    };

export type ConnectMacMailParams = {
  readonly workspaceId: WorkspaceId;
  readonly isStillWanted?: () => boolean;
};

export type MacMailOutcome =
  | { readonly kind: 'connected'; readonly count: number }
  | { readonly kind: 'none' }
  | { readonly kind: 'dropped' }
  | {
      readonly kind: 'failed';
      readonly reason: MailFailureKind | 'not_saved';
      readonly message: string;
    };

export type DisconnectMailAccountParams = {
  readonly accountId: MailAccountId;
};

export type ShowMailAccountParams = {
  readonly workspaceId: WorkspaceId;
  readonly accountId: MailAccountId;
  readonly isShown: boolean;
};

export type MarkMailRowParams = {
  readonly rowHash: string;
  readonly lastMailAt: number;
} & ({ readonly kind: 'done' | 'seen' } | { readonly kind: 'later'; readonly until: number });

export type UndoMailMarkParams = {
  readonly rowHash: string;
  readonly kind: MailMarkKind;
};

export type MailHideParams = {
  readonly kind: MailHideKind;
  readonly value: string;
};

export type SealMailParams = {
  readonly message: MailMessage;
  readonly lock: MailLock;
};

export type MailChatParams = {
  readonly workspaceId: WorkspaceId;
  readonly rowHash: string;
};

export type MailTurnParams = MailChatParams & {
  readonly turn: MailChatTurn;
};

export type ChangeMailDeskParams = MailChatParams & {
  readonly change: MailDeskChange;
};

export type LoadMailLookParams = {
  readonly workspaceId: WorkspaceId;
  readonly rowHash: string | null;
};

export type AskMailDraftParams = MailChatParams & {
  readonly goal: string;
};

export type NoteMailOnScreenParams = {
  readonly workspaceId: WorkspaceId;
  readonly rowHash: string | null;
};
