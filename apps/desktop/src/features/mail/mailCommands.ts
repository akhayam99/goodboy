import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import type {
  MailAccount,
  MailAccountId,
  MailBoxName,
  MailConnectRequest,
  MailDomainAge,
  MailDraftRequest,
  MailList,
  MailListRequest,
  MailMacAccount,
  MailMacPane,
  MailMacState,
  MailSenderLogo,
  MailWhole,
} from '@goodboy/types';
import { invokeCommand } from '../../shared/lib/invokeCommand';
import { isTauriRuntime } from '../../shared/lib/isTauriRuntime';

type ConnectParams = {
  readonly request: MailConnectRequest;
};

type AccountParams = {
  readonly accountId: MailAccountId;
};

type ListParams = {
  readonly request: MailListRequest;
};

type TextParams = {
  readonly account: MailAccount;
  readonly box: MailBoxName;
  readonly uid: number;
};

type WatchParams = {
  readonly accounts: ReadonlyArray<MailAccount>;
  readonly isRestart: boolean;
};

type DraftParams = {
  readonly request: MailDraftRequest;
};

type DomainParams = {
  readonly domain: string;
};

type PaneParams = {
  readonly pane: MailMacPane;
};

type ChangedParams = {
  readonly onChanged: (params: AccountParams) => void;
};

export const mailCommands = {
  connect: ({ request }: ConnectParams): Promise<MailAccount> =>
    invokeCommand<MailAccount>('mail_connect', { request }),
  macAccounts: (): Promise<ReadonlyArray<MailMacAccount>> =>
    invokeCommand<ReadonlyArray<MailMacAccount>>('mail_mac_accounts'),
  macState: (): Promise<MailMacState> => invokeCommand<MailMacState>('mail_mac_state'),
  macSettings: ({ pane }: PaneParams): Promise<void> =>
    invokeCommand<void>('mail_mac_settings', { pane }),
  forget: ({ accountId }: AccountParams): Promise<void> =>
    invokeCommand<void>('mail_forget', { accountId }),
  forgetLogos: (): Promise<void> => invokeCommand<void>('mail_forget_logos'),
  list: ({ request }: ListParams): Promise<MailList> =>
    invokeCommand<MailList>('mail_list', { request }),
  text: ({ account, box, uid }: TextParams): Promise<MailWhole> =>
    invokeCommand<MailWhole>('mail_text', { account, box, uid }),
  watch: ({ accounts, isRestart }: WatchParams): Promise<void> =>
    invokeCommand<void>('mail_watch', { accounts, isRestart }),
  putDraft: ({ request }: DraftParams): Promise<void> =>
    invokeCommand<void>('mail_put_draft', { request }),
  senderLogo: ({ domain }: DomainParams): Promise<MailSenderLogo> =>
    invokeCommand<MailSenderLogo>('mail_sender_logo', { domain }),
  domainAge: ({ domain }: DomainParams): Promise<MailDomainAge> =>
    invokeCommand<MailDomainAge>('mail_domain_age', { domain }),
  listenChanged: async ({ onChanged }: ChangedParams): Promise<UnlistenFn> => {
    if (!isTauriRuntime()) {
      return () => undefined;
    }
    const stop = await listen<AccountParams>('mail://changed', ({ payload }) => onChanged(payload));
    return () => {
      if (isTauriRuntime()) {
        stop();
      }
    };
  },
};
