import type {
  MailAccount,
  MailAccountId,
  MailConnectRequest,
  MailFailureKind,
  MailHideKind,
  MailMarkKind,
  ProjectId,
  WorkspaceId,
} from '@goodboy/types';

export type LoadMailParams = {
  readonly workspaceId: WorkspaceId;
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

export type DisconnectMailAccountParams = {
  readonly accountId: MailAccountId;
};

export type SetWorkspaceMailAccountsParams = {
  readonly workspaceId: WorkspaceId;
  readonly accountIds: ReadonlyArray<MailAccountId>;
};

export type SetMailWaitingParams = {
  readonly workspaceId: WorkspaceId;
  readonly count: number;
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

export type StartMailCheckParams = {
  readonly workspaceId: WorkspaceId;
  readonly rowHash: string;
  readonly projectId: ProjectId | null;
  readonly question: string;
};
