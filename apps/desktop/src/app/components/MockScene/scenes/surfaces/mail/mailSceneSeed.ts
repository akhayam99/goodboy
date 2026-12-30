import {
  brandId,
  type MailAccount,
  type MailAccountFailure,
  type MailAccountId,
  type MailHide,
  type MailMark,
  type MailMessage,
} from '@goodboy/types';
import { SETTING_PROFILE_NAME } from '../../../../../../features/settings/settings';
import { mailChatKeyOf } from '../../../../../../features/mail/work/mailChatKeyOf';
import { mailRowHashOf } from '../../../../../../features/mail/view/mailRowHashOf';
import { taskAnswers } from '../../../../../../features/tracker-create/testing/taskAnswers';
import type { ProviderDisplayInfo } from '../../../../../../features/providers/providers';
import type { MailConnectDraft } from '../../../../../../store/slices/mail/state';
import type { MailConnectOutcome } from '../../../../../../store/slices/mail/types';
import { useAppStore } from '../../../../../../store';
import type { CommitResult } from '../../../../../../store/runtime/state-writes/commitAfterConfirm';
import { WORKSPACE_ID } from '../../BoardScene';
import { mockSceneIpc } from '../../mockSceneIpc';
import {
  LETTER_FORMATTED,
  LETTER_PLAIN,
  NOTICE_FORMATTED,
  NOTICE_PLAIN,
  OFFER_FORMATTED,
  OFFER_PLAIN,
} from './mailLetterSeed';
import { MAIL_CHATS } from './mailChatSeed';
import { seedReaderTasks } from '../task-create/seedReaderTasks';
import { payloadString } from '../../audit/ipcPayload';

export type MailSceneVariant =
  | 'home'
  | 'search'
  | 'open'
  | 'letter'
  | 'letter-question'
  | 'letter-plain'
  | 'letter-notice'
  | 'letter-offer'
  | 'letter-warning'
  | 'draft'
  | 'answer'
  | 'questions'
  | 'chat-folded'
  | 'chat-draft'
  | 'chat-long'
  | 'chat-failed'
  | 'code-offer'
  | 'code-found'
  | 'session'
  | 'task'
  | 'task-made'
  | 'check'
  | 'imitation'
  | 'unsigned'
  | 'pile'
  | 'notices'
  | 'locked'
  | 'closed'
  | 'account'
  | 'folded'
  | 'empty'
  | 'connect'
  | 'connect-none'
  | 'connect-denied'
  | 'connect-exposed'
  | 'connect-address'
  | 'connect-work'
  | 'connect-make'
  | 'connect-reasons'
  | 'connect-paste'
  | 'connect-trying'
  | 'connect-refused'
  | 'connect-other'
  | 'connected'
  | 'moved'
  | 'accounts-one'
  | 'accounts-three'
  | 'accounts-seven'
  | 'waking'
  | 'refreshing'
  | 'failed'
  | 'failed-one'
  | 'unread'
  | 'sent-missing'
  | 'reading'
  | 'busy'
  | 'busy-some'
  | 'no-mail';

type DraftSeed = Pick<MailConnectDraft, 'mailbox' | 'step'> & Partial<MailConnectDraft>;

const DRAFTS: Readonly<Partial<Record<MailSceneVariant, DraftSeed>>> = {
  'connect-address': { mailbox: 'gmail', step: 'address', address: '' },
  'connect-work': { mailbox: 'gmail', step: 'address', address: 'robin@harborline.example' },
  'connect-make': { mailbox: 'gmail', step: 'make' },
  'connect-reasons': { mailbox: 'gmail', step: 'make' },
  'connect-paste': { mailbox: 'gmail', step: 'password' },
  'connect-trying': { mailbox: 'gmail', step: 'password' },
  'connect-refused': { mailbox: 'gmail', step: 'password' },
  'connect-other': {
    mailbox: 'other',
    step: 'server',
    address: 'robin@harborline.example',
    host: 'imap.harborline.example',
  },
};

const PASTED = 'abcd efgh ijkl mnop';

const HOUR_MS = 3_600_000;
const BUSY_WAIT_MS = 60_000;
const LISTED_AGO_MS = 130_000;
const NOW = Date.now();

const ACCOUNT: MailAccount = {
  id: brandId<MailAccountId>({ value: 'scene-mailbox' }),
  address: 'robin@harborline.example',
  host: 'imap.harborline.example',
  port: 993,
  source: 'imap',
  macId: null,
  createdAt: NOW - 1000 * HOUR_MS,
};

const MAC_ADDRESSES = [
  'robin@harborline.example',
  'robin.hale@northwind.example',
  'robin.hale.home@acme.example',
  'billing-and-supplier-invoices-europe@payments.harborline.example',
  'oncall-rotation-primary@ledger-core.harborline.example',
  'robin@cascadia.example',
  'conference-speakers-and-travel-2027@events.northwind.example',
];

const MAC_ACCOUNTS: ReadonlyArray<MailAccount> = MAC_ADDRESSES.map((address, index) => ({
  ...ACCOUNT,
  id: index === 0 ? ACCOUNT.id : brandId<MailAccountId>({ value: `scene-mac-${index}` }),
  address,
  port: 0,
  source: 'mac',
  macId: `scene-mail-${index}`,
}));

const accountsOf = ({ variant }: VariantParams): ReadonlyArray<MailAccount> => {
  const counts: Partial<Record<MailSceneVariant, number>> = {
    'accounts-one': 1,
    'accounts-three': 3,
    'accounts-seven': 7,
    waking: 1,
    unread: 1,
    reading: 3,
    busy: 1,
    'busy-some': 1,
  };
  if (variant === 'failed-one') {
    return [ACCOUNT, ...MAC_ACCOUNTS.slice(3, 4)];
  }
  const count = counts[variant];
  return count === undefined ? [ACCOUNT] : MAC_ACCOUNTS.slice(0, count);
};

type MailParams = Partial<Omit<MailMessage, 'from' | 'at' | 'uid'>> & {
  readonly uid: number;
  readonly from: string;
  readonly name?: string;
  readonly hoursAgo: number;
};

const mail = ({ uid, from, name = '', hoursAgo, ...rest }: MailParams): MailMessage => ({
  id: `scene-mail-${uid}`,
  accountId: ACCOUNT.id,
  box: 'inbox',
  uid,
  from: { name, address: from },
  to: [ACCOUNT.address],
  cc: [],
  replyTo: null,
  subject: '',
  at: NOW - hoursAgo * HOUR_MS,
  text: '',
  spans: null,
  isTextCut: false,
  hasFormatted: false,
  headers: {},
  refs: [],
  invite: null,
  isReported: true,
  isVerified: true,
  signedBy: from.slice(from.indexOf('@') + 1),
  linkHosts: [],
  attachments: [],
  ...rest,
});

const UNSUBSCRIBE = { 'list-unsubscribe': '<mailto:leave@news.example>' };

type SentParams = {
  readonly uid: number;
  readonly to: string;
};

const sent = ({ uid, to }: SentParams): MailMessage =>
  mail({ uid, from: ACCOUNT.address, box: 'sent', to: [to], subject: 'Notes', hoursAgo: 300 });

const YOU: ReadonlyArray<MailMessage> = [
  mail({
    uid: 1,
    from: 'nora@northwind.example',
    name: 'Nora Vale',
    subject: 'Refund rounding on two invoices',
    hoursAgo: 0.2,
    text: 'Hi Robin,\n\ntwo invoices of last week are off by one cent after a refund. Our accountant closes the month on Friday and asked me about it.\n\nCan you tell me if the fix lands by Friday, or if we should correct them by hand?\n\nThanks, Nora',
    attachments: [{ name: 'invoices.pdf', mimeType: 'application/pdf', size: 84 * 1024 }],
  }),
  mail({
    uid: 2,
    from: 'dana@cascadia.example',
    name: 'Dana Ortiz',
    subject: 'Dates for the rollout',
    hoursAgo: 1,
    text: 'Hello Robin,\n\nI have two dates free, 12 and 19 January. Which one works for your team?\n\nDana',
  }),
  mail({
    uid: 3,
    from: 'notifications@github.com',
    name: 'Sam Keller',
    subject: '[harborline/payments-api] Round once per invoice (PR #412)',
    hoursAgo: 2,
    headers: {
      'x-github-reason': 'review_requested',
      'list-id': 'harborline/payments-api <payments-api.harborline.github.com>',
    },
    refs: ['<harborline/payments-api/pull/412@github.com>'],
    text: 'Sam Keller requested your review on this pull request.\n\nhttps://github.com/harborline/payments-api/pull/412',
    linkHosts: ['github.com'],
  }),
  mail({
    uid: 4,
    from: 'billing@cascadiahosting.example',
    name: 'Cascadia Hosting',
    subject: 'Invoice 2026-118',
    hoursAgo: 26,
    text: 'Your invoice 2026-118 is ready.\n\nTotal 340.00 €, due on 4 January.',
  }),
  mail({
    uid: 10,
    from: 'no-reply-dev@apps.acmepay.example',
    name: 'Acme Pay Developers',
    subject: '[Action Required by January 3] Verify your developer account',
    hoursAgo: 16,
    text: 'Hello Robin,\n\nthis is a reminder to verify your identity by 3 January. Until then no new app can be published.\n\nPlease do not reply to this message.',
  }),
];

const WARNING = mail({
  uid: 5,
  from: 'alert@cascad1a.example',
  name: 'Cascadia Security',
  subject: 'Your account is limited',
  hoursAgo: 3,
  isVerified: false,
  signedBy: 'cascad1a.example',
  linkHosts: ['login-secure.example'],
  text: 'Dear customer, we limited your account. Confirm your details within 24 hours at https://login-secure.example/confirm',
});

const UNSIGNED = mail({
  uid: 40,
  from: 'dana@cascadia.example',
  name: 'Dana Ortiz',
  subject: 'New bank details for our invoices',
  hoursAgo: 2.5,
  isVerified: false,
  signedBy: null,
  text: 'Hello Robin,\n\nour bank changed. Please pay the next invoice to the new account, I will send the number today.\n\nDana',
});

const KNOW: ReadonlyArray<MailMessage> = [
  mail({
    uid: 6,
    from: 'tracking@northwindparcel.example',
    name: 'Northwind Parcel',
    subject: 'Your parcel is out for delivery',
    hoursAgo: 1.5,
    text: 'Your parcel is out for delivery. It arrives today between 9:00 and 13:00.\n\nDesk lamp, and 1 more item. Order total 54.80 €.',
  }),
  mail({
    uid: 7,
    from: 'receipts@acmepay.example',
    name: 'Acme Pay',
    subject: 'You paid 24.90 € to Acme Cloud',
    hoursAgo: 4,
    text: 'You sent a payment of 24.90 € to Acme Cloud.',
  }),
  mail({
    uid: 8,
    from: 'alerts@cascadiabank.example',
    name: 'Cascadia Bank',
    subject: 'Payment received',
    hoursAgo: 5,
    text: 'Luca Berti sent you 48.00 €.',
  }),
  mail({
    uid: 9,
    from: 'dana@cascadia.example',
    name: 'Dana Ortiz',
    subject: 'Rollout check',
    hoursAgo: 6,
    invite: { uid: 'rollout-check', method: 'REQUEST' },
    text: 'Rollout check on Tuesday, 16:00 to 16:30.',
  }),
];

const JOB_LINKS = [1, 2, 3, 4]
  .map((index) => `https://search.acmepay.example/view/42${index}?otpToken=MTk0${index}f8`)
  .join('\n');

const NEWS_FROM = [
  ['news@northwind.example', 'Northwind Weekly', 'What changed in December'],
  ['news@acme.example', 'Acme Cloud', 'Two new regions are open'],
  ['news@cascadianotes.example', 'Cascadia Notes', 'The year in ten charts'],
  ['news@harborlinedigest.example', 'Harborline Digest', 'Five stories from the team'],
] as const;

const PILED: ReadonlyArray<MailMessage> = [
  ...NEWS_FROM.map(([from, name, subject], index) =>
    mail({
      uid: 20 + index,
      from,
      name,
      subject,
      hoursAgo: 6 + index * 3,
      headers: UNSUBSCRIBE,
      text: 'The monthly notes, in short.',
    }),
  ),
  mail({
    uid: 30,
    from: 'receipts@acmepay.example',
    name: 'Acme Pay',
    subject: 'Receipt for 12.00 €',
    hoursAgo: 96,
    text: 'You paid 12.00 € to Acme Cloud.',
  }),
  mail({
    uid: 31,
    from: 'receipts@northwindparcel.example',
    name: 'Northwind Parcel',
    subject: 'Receipt for your order, 31.90 €',
    hoursAgo: 144,
    text: 'You paid 31.90 €.',
  }),
  mail({
    uid: 33,
    from: 'notifications@ledger.example',
    name: 'ledger-core',
    subject: 'Nightly run finished',
    hoursAgo: 8,
    text: 'The nightly run finished.',
  }),
  mail({
    uid: 37,
    from: 'jobs-noreply@northwindjobs.example',
    name: 'Northwind Jobs',
    subject: 'Frontend developer at Cascadia, and 4 more',
    hoursAgo: 5,
    headers: UNSUBSCRIBE,
    text: `Five new jobs near you.\n\n${JOB_LINKS}`,
  }),
  mail({
    uid: 38,
    from: 'search-noreply@acmepay.example',
    name: 'Acme Search Team',
    subject: 'Your December search performance',
    hoursAgo: 9,
    text: `Your site had 120 clicks in December.\n\n${JOB_LINKS}`,
  }),
  mail({
    uid: 39,
    from: 'assistenza@acmepay.example',
    subject: 'Terms of use, what changes',
    hoursAgo: 12,
    text: 'The terms change on 1 February. Please do not reply to this mail.',
  }),
  mail({
    uid: 41,
    from: 'assistenza@acmepay.example',
    name: 'Acme Pay',
    subject: 'Your yearly summary is ready',
    hoursAgo: 20,
    text: 'See the summary in the app. Please do not reply to this mail.',
  }),
  mail({
    uid: 34,
    from: 'no-reply@harborline.example',
    name: 'Harborline sign in',
    subject: 'Your sign-in code is 482913',
    hoursAgo: 0.7,
    text: 'Your sign-in code is 482913.',
  }),
  mail({
    uid: 35,
    from: 'sam@acme.example',
    name: 'Sam Keller',
    subject: 'Access to notify-relay',
    hoursAgo: 50,
    text: 'Sure, I will look.',
  }),
  mail({
    uid: 36,
    from: ACCOUNT.address,
    box: 'sent',
    to: ['sam@acme.example'],
    subject: 'Re: Access to notify-relay',
    refs: ['scene-mail-35'],
    hoursAgo: 48,
    text: 'Can you open it today?',
  }),
];

const SENT: ReadonlyArray<MailMessage> = [
  sent({ uid: 90, to: 'dana@cascadia.example' }),
  sent({ uid: 91, to: 'nora@northwind.example' }),
  sent({ uid: 92, to: 'help@northwindparcel.example' }),
  sent({ uid: 93, to: 'help@acmepay.example' }),
  sent({ uid: 94, to: 'help@cascadiabank.example' }),
];

const LETTERS: ReadonlyArray<MailMessage> = [
  mail({
    uid: 62,
    from: 'registry@cascadia.example',
    name: 'Cascadia Registry',
    subject: 'Can you change the address of your registry by 9 March?',
    hoursAgo: 0.1,
    text: NOTICE_PLAIN,
    hasFormatted: true,
  }),
  mail({
    uid: 63,
    from: 'offers@northwindshop.example',
    name: 'Northwind Shop',
    subject: 'Can you use 60 free days?',
    hoursAgo: 0.2,
    text: OFFER_PLAIN,
    hasFormatted: true,
  }),
  mail({
    uid: 60,
    from: 'service@northwindpay.example',
    name: 'Northwind Pay',
    subject: 'Receipt for your payment to Acme Cloud',
    hoursAgo: 0.3,
    text: LETTER_FORMATTED.text,
    spans: LETTER_FORMATTED.spans,
  }),
  mail({
    uid: 61,
    from: 'hello@cascadianotes.example',
    name: 'Cascadia Weekly',
    subject: 'New year, new notes',
    hoursAgo: 0.5,
    headers: UNSUBSCRIBE,
    text: LETTER_PLAIN.text,
  }),
];

type VariantParams = { readonly variant: MailSceneVariant };

const messagesOf = ({ variant }: VariantParams) => {
  if (variant === 'empty') {
    return [WARNING, ...PILED, ...SENT];
  }
  const letters = variant.startsWith('letter') ? LETTERS : [];
  const suspect = variant === 'unsigned' ? UNSIGNED : WARNING;
  return [...letters, ...YOU, suspect, ...KNOW, ...PILED, ...SENT];
};

const LOGOS: Readonly<Record<string, string>> = {
  'northwindparcel.example': 'royalblue',
  'acmepay.example': 'teal',
  'cascadiabank.example': 'sienna',
};

type DomainParams = { readonly domain: string };

const logoOf = ({ domain }: DomainParams): string | null => {
  const color = LOGOS[domain];
  if (color === undefined) {
    return null;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="${color}"/><path d="M9 27 20 10l11 17z" fill="white"/></svg>`;
  return `data:image/svg+xml;base64,${btoa(svg)}`;
};

const SEEN_KEYS = [
  'code:github:harborline/payments-api#412',
  'money:cascadiahosting.example:2026-118',
];

const READER: ProviderDisplayInfo = {
  id: 'anthropic',
  label: 'Claude',
  binary: 'claude',
  connection: 'connected',
  error: null,
  version: null,
  identity: null,
  docsUrl: 'https://harborline.example/docs',
  capabilities: { models: [] },
};

const DRAFTED = JSON.stringify({
  reply:
    'Hi Dana,\n\nthanks. [12 or 19 January] works for us. I will send you the list of who joins.\n\nRobin',
});
const DRAFTED_FOR_NORA = JSON.stringify({
  reply:
    'Hi Nora,\n\nthanks for the two invoices. [The fix lands by Friday / Please correct them by hand.]\n\nRobin',
});

const seedHashedRows = async ({ variant }: VariantParams): Promise<void> => {
  const chatHash = await mailRowHashOf({ key: 'talk:scene-mail-1' });
  const marks: ReadonlyArray<MailMark> = await Promise.all(
    SEEN_KEYS.map(async (key): Promise<MailMark> => ({
      rowHash: await mailRowHashOf({ key }),
      kind: 'seen',
      lastMailAt: NOW,
      until: null,
      createdAt: NOW,
    })),
  );
  const chat = MAIL_CHATS[variant];
  useAppStore.setState({
    mailMarks: marks,
    mailChats:
      chat === undefined
        ? {}
        : { [mailChatKeyOf({ workspaceId: WORKSPACE_ID, rowHash: chatHash })]: chat },
  });
};

const failuresOf = ({ variant }: VariantParams): ReadonlyArray<MailAccountFailure> => {
  if (variant === 'failed') {
    return [{ accountId: ACCOUNT.id, kind: 'network', message: 'The host did not answer' }];
  }
  if (variant === 'failed-one') {
    return MAC_ACCOUNTS.slice(3, 4).map((account) => ({
      accountId: account.id,
      kind: 'timeout',
      message: 'Mail took too long to answer',
    }));
  }
  if (variant === 'unread') {
    return accountsOf({ variant }).map((account) => ({
      accountId: account.id,
      kind: 'mac_loading',
      message: 'Mail is still bringing in your mail',
    }));
  }
  return [];
};

const EMPTY_LISTS: ReadonlySet<MailSceneVariant> = new Set([
  'waking',
  'unread',
  'reading',
  'busy',
  'no-mail',
]);

const BUSY_LISTS: ReadonlySet<MailSceneVariant> = new Set(['busy', 'busy-some']);

const TASK_VARIANTS: ReadonlySet<MailSceneVariant> = new Set(['task', 'task-made']);

const TASK_ANSWERS: Readonly<Record<string, () => unknown>> = taskAnswers;

const PARTIAL_LISTS: ReadonlySet<MailSceneVariant> = new Set(['reading', 'busy', 'busy-some']);

export const installMailScene = ({ variant }: VariantParams): void => {
  mockSceneIpc((command, payload) => {
    if (command === 'mail_mac_state') {
      if (variant === 'connect-exposed') {
        return 'exposed';
      }
      return variant === 'connect-denied' ? 'denied' : 'unasked';
    }
    if (command === 'mail_mac_accounts') {
      return [];
    }
    if (command === 'mail_text') {
      const isNotice = payload !== undefined && 'uid' in payload && payload.uid === 62;
      return {
        text: { text: isNotice ? NOTICE_PLAIN : OFFER_PLAIN, spans: null, isTextCut: false },
        formatted: isNotice ? NOTICE_FORMATTED : OFFER_FORMATTED,
        undrawn: null,
        linkHosts: [],
      };
    }
    if (command === 'mail_sender_logo') {
      const domain = payloadString({ payload, key: 'domain' }) ?? '';
      return { domain, logo: logoOf({ domain }) };
    }
    if (command === 'mail_domain_age') {
      return {
        domain: payloadString({ payload, key: 'domain' }) ?? '',
        registeredAt: Date.parse('2014-07-02T10:00:00Z'),
      };
    }
    if (TASK_VARIANTS.has(variant) && command in TASK_ANSWERS) {
      return TASK_ANSWERS[command]?.();
    }
    if (command === 'summarize_session') {
      return {
        stdout: JSON.stringify({
          type: 'result',
          result: variant === 'chat-draft' ? DRAFTED_FOR_NORA : DRAFTED,
        }),
        stderr: '',
        exitCode: 0,
      };
    }
    return null;
  });
  const hides: ReadonlyArray<MailHide> =
    variant === 'folded'
      ? [
          { kind: 'zone', value: 'know', createdAt: NOW },
          { kind: 'zone', value: 'away', createdAt: NOW },
        ]
      : [];
  const isConnected = variant === 'connected' || variant === 'moved';
  const draft = DRAFTS[variant];
  if (variant === 'connect-trying' || variant === 'connect-refused') {
    Object.defineProperty(window.navigator, 'clipboard', {
      configurable: true,
      value: { readText: async () => PASTED },
    });
  }
  const accounts = variant.startsWith('connect') && !isConnected ? [] : accountsOf({ variant });
  useAppStore.setState((state) => ({
    settings: { ...state.settings, [SETTING_PROFILE_NAME]: 'Robin Hale' },
    projects: state.projects.map((project) =>
      project.name === 'payments-api'
        ? { ...project, remoteUrl: 'https://github.com/harborline/payments-api.git' }
        : project,
    ),
    mailAccounts: accounts,
    mailWorkspaceAccounts: accounts.map((account) => ({
      workspaceId: WORKSPACE_ID,
      accountId: account.id,
    })),
    mailWelcomes:
      accounts.length > 1 && variant !== 'failed-one'
        ? { [WORKSPACE_ID]: accounts.map((account) => account.id) }
        : {},
    mailConnects:
      draft === undefined
        ? {}
        : {
            [WORKSPACE_ID]: {
              picked: draft.mailbox,
              address: ACCOUNT.address,
              host: '',
              port: '993',
              failure: null,
              ...draft,
            },
          },
    mailConnected: isConnected
      ? { [WORKSPACE_ID]: { accountId: ACCOUNT.id, wasOnMac: variant === 'moved' } }
      : {},
    mailRefreshing: { [WORKSPACE_ID]: variant === 'refreshing' },
    mailInboxes: {
      [WORKSPACE_ID]: {
        list: {
          items: EMPTY_LISTS.has(variant) ? [] : messagesOf({ variant }),
          failedAccounts: failuresOf({ variant }),
          sentMissing: variant === 'sent-missing' ? [ACCOUNT.id] : [],
          isCut: false,
          isPartial: PARTIAL_LISTS.has(variant),
          missed: variant === 'accounts-seven' ? 2 : 0,
          isWaking: variant === 'waking',
          isBusy: BUSY_LISTS.has(variant),
          waitMs: BUSY_LISTS.has(variant) ? BUSY_WAIT_MS : 0,
          listedAt: EMPTY_LISTS.has(variant) ? null : NOW - LISTED_AGO_MS,
        },
        readAt: NOW - 2 * HOUR_MS,
        error: null,
        isStopped: false,
      },
    },
    providers: [READER],
    mailChecks: {},
    mailMarks: [],
    mailHides: hides,
    connectMailAccount: (): Promise<MailConnectOutcome> =>
      variant === 'connect-trying'
        ? new Promise(() => undefined)
        : Promise.resolve({
            isOk: false,
            kind: 'sign_in_refused',
            message: 'The sign in was refused',
          }),
    loadMail: async () => undefined,
    loadMailAccounts: async () => undefined,
    markMailRow: async (): Promise<CommitResult<void>> => ({ isOk: true, value: undefined }),
  }));
  if (TASK_VARIANTS.has(variant)) {
    seedReaderTasks({ workspaceId: WORKSPACE_ID, source: { kind: 'mail', permalink: '' } });
  }
  void seedHashedRows({ variant });
};
