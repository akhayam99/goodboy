// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { insertWorkspace } from '@goodboy/db';
import {
  brandId,
  type MailAccount,
  type MailAccountId,
  type MailMessage,
  type WorkspaceId,
} from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { mailRowHashOf } from '../../view/mailRowHashOf';
import { MAIL_NOW, mailMessageOf } from '../../view/testing/mailMessageOf';
import { MailPage } from '.';

const WAIT = { timeout: 10_000 };
const BOX: MailAccount = {
  id: brandId<MailAccountId>({ value: 'box-work' }),
  address: 'me@harborline.example',
  host: 'imap.harborline.example',
  port: 993,
  source: 'imap',
  macId: null,
  createdAt: 10,
};
const LIST = { 'list-unsubscribe': '<https://acme.example/u>' };
const NOW = Date.now();

type MailParams = Parameters<typeof mailMessageOf>[0];

const mailOf = ({ hoursAgo = 1, ...rest }: NonNullable<MailParams>): MailMessage =>
  mailMessageOf({ ...rest, hoursAgo: (MAIL_NOW - NOW) / 3_600_000 + hoursAgo });

const TERMS = mailOf({
  uid: 1,
  from: 'no-reply@cascadia.example',
  name: 'Cascadia',
  subject: 'New terms',
  text: 'The terms change in March.',
  hoursAgo: 90,
});
const IDEAS = mailOf({
  uid: 2,
  from: 'no-reply@acme.example',
  name: 'Acme Ideas',
  subject: 'Ideas 12',
  text: 'Twelve ideas for the garden.',
  hoursAgo: 80,
});
const OLDER_IDEAS = mailOf({
  uid: 3,
  from: 'no-reply@acme.example',
  name: 'Acme Ideas',
  subject: 'Ideas 11',
  text: 'Eleven ideas for the garden.',
  headers: LIST,
  hoursAgo: 100,
});
const ORDER = mailOf({
  uid: 4,
  from: 'service@acme.example',
  name: 'Acme Shop',
  subject: 'Re: Order 8842',
  text: 'We looked at it.',
  refs: ['sent-1'],
  hoursAgo: 80,
});
const SENT = mailOf({
  uid: 5,
  id: 'sent-1',
  box: 'sent',
  from: BOX.address,
  to: ['service@acme.example'],
  subject: 'Order 8842',
  text: 'Where is it?',
  hoursAgo: 85,
});
const NORA = mailOf({
  uid: 6,
  id: 'nora-1',
  name: 'Nora Vale',
  subject: 'Two invoices',
  text: 'Can you check the first one?',
  hoursAgo: 3,
});
const NORA_AGAIN = mailOf({
  uid: 7,
  id: 'nora-2',
  name: 'Nora Vale',
  subject: 'The second invoice',
  text: 'Can you check the second one?',
  refs: ['nora-1'],
  hoursAgo: 1,
});
const DANA = mailOf({
  uid: 8,
  from: 'dana@northwind.example',
  name: 'Dana Ortiz',
  subject: 'Friday',
  text: 'Can you come on Friday?',
  hoursAgo: 2,
});
const LEE = mailOf({
  uid: 10,
  from: 'lee@northwind.example',
  name: 'Lee Marsh',
  subject: 'The keys',
  text: 'Can you bring the keys?',
  hoursAgo: 1,
});
const FIVE = [21, 22, 23, 24, 25].map((uid) =>
  mailOf({
    uid,
    from: `no-reply@cascadia${uid}.example`,
    name: `Cascadia ${uid}`,
    subject: `Terms ${uid}`,
    text: `The terms number ${uid}.`,
    hoursAgo: 80 + uid,
  }),
);
const NEWS = [11, 12, 13].map((uid) =>
  mailOf({
    uid,
    from: 'news@northwind.example',
    name: 'Northwind Weekly',
    subject: `Weekly ${uid}`,
    text: `What happened in week ${uid}.`,
    headers: LIST,
    hoursAgo: uid,
  }),
);

let useAppStore: StoryStore;
let harborline: WorkspaceId;
let items: ReadonlyArray<MailMessage> = [];

type ItemsParams = { readonly mails: ReadonlyArray<MailMessage> };

const show = async ({ mails }: ItemsParams) => {
  items = mails;
  await useAppStore.getState().connectMailAccount({
    workspaceId: harborline,
    request: { address: BOX.address, host: BOX.host, port: 993, password: 'for-tests' },
  });
  render(
    <ToastProvider>
      <MailPage workspaceId={harborline} />
    </ToastProvider>,
  );
};

const arrive = async ({ mails }: ItemsParams) => {
  items = mails;
  await act(async () => {
    await useAppStore.getState().loadMail({ workspaceId: harborline, canOpenMail: false });
  });
};

type NameParams = { readonly name: RegExp };

const press = async ({ name }: NameParams) => {
  fireEvent.click(await screen.findByRole('button', { name }, WAIT));
};

const rowNames = () =>
  [...document.querySelectorAll('[data-mail-row] [aria-label^="Open "]')].map((row) =>
    row.getAttribute('aria-label'),
  );

const textOnScreen = () => document.querySelector('[data-mail-text]')?.textContent ?? null;

const doneMarks = () =>
  useAppStore.getState().mailMarks.filter(({ kind }) => kind === 'done' || kind === 'later');

const strike = async (...keys: ReadonlyArray<'j' | 'k' | 'e' | 'Enter' | 'Escape'>) => {
  for (const key of keys) {
    const code = key.length === 1 ? `Key${key.toUpperCase()}` : key;
    await act(async () => {
      fireEvent.keyDown(window, { key, code });
    });
  }
};

const talkHash = () => mailRowHashOf({ key: 'talk:nora-1' });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  harborline = nextWorkspaceId();
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: harborline }) });
  useAppStore.setState({ currentWorkspaceId: harborline });
  stubStoryInvoke({
    mail_connect: () => BOX,
    mail_watch: () => undefined,
    mail_list: () => ({
      items,
      failedAccounts: [],
      isCut: false,
      isPartial: false,
      missed: 0,
      sentMissing: [],
      isWaking: false,
      isBusy: false,
      waitMs: 0,
      listedAt: null,
    }),
    mail_sender_logo: () => ({ domain: 'x', logo: null }),
  });
});

afterEach(() => {
  cleanup();
});

describe('the mail on screen while others arrive', () => {
  it.each([
    ['moves to the newsletters', IDEAS, OLDER_IDEAS, 'Acme Ideas', 'Newsletters'],
    ['turns out to be an answer', ORDER, SENT, 'Acme Shop', null],
  ])('stays when it %s', async (_, opened, later, sender, label) => {
    await show({ mails: [TERMS, opened] });
    await press({ name: /^Notices/ });
    await press({ name: new RegExp(`^Open ${sender}`) });
    await waitFor(() => expect(textOnScreen()).toBe(opened.text), WAIT);
    const drawn = document.querySelector('[data-mail-text]');

    await arrive({ mails: [TERMS, opened, later] });
    await waitFor(() => expect(screen.queryByText(/^Notices/)).toBeNull(), WAIT);

    expect(textOnScreen()).toBe(opened.text);
    expect(document.querySelector('[data-mail-text]')).toBe(drawn);
    if (label !== null) {
      screen.getByText(new RegExp(`^${label}`));
    }
  });

  it('stays when it moves to a hidden group, and Done takes that one', async () => {
    await useAppStore.getState().hideMail({ kind: 'pile', value: 'news' });
    await show({ mails: [TERMS, IDEAS] });
    await press({ name: /^Notices/ });
    await press({ name: /^Open Acme Ideas/ });
    await waitFor(() => expect(textOnScreen()).toBe(IDEAS.text), WAIT);

    await arrive({ mails: [TERMS, IDEAS, OLDER_IDEAS] });
    await waitFor(() => expect(screen.queryByText(/^Notices/)).toBeNull(), WAIT);
    expect(textOnScreen()).toBe(IDEAS.text);

    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(textOnScreen()).toBeNull(), WAIT);
    expect(doneMarks()).toMatchObject([{ kind: 'done', lastMailAt: IDEAS.at }]);
  });

  it.each([
    ['Done', () => fireEvent.click(screen.getByRole('button', { name: 'Done' }))],
    ['E', () => fireEvent.keyDown(window, { key: 'e', code: 'KeyE' })],
  ])('is the only one %s takes when a newer one joined it', async (_, finish) => {
    await show({ mails: [NORA] });
    await press({ name: /^Open Nora Vale/ });
    await waitFor(() => expect(textOnScreen()).toBe(NORA.text), WAIT);

    await arrive({ mails: [NORA, NORA_AGAIN] });
    await screen.findByRole('button', { name: 'Open Nora Vale: The second invoice' }, WAIT);
    expect(textOnScreen()).toBe(NORA.text);
    finish();

    await waitFor(() => expect(textOnScreen()).toBe(NORA_AGAIN.text), WAIT);
    expect(doneMarks()).toMatchObject([
      { kind: 'done', rowHash: await talkHash(), lastMailAt: NORA.at },
    ]);
  });

  it('stays when I write again before anyone answers, and Done takes that one', async () => {
    const again = mailOf({
      uid: 15,
      id: 'sent-2',
      box: 'sent',
      from: BOX.address,
      to: SENT.to,
      subject: 'Re: Order 8842',
      text: 'Any news?',
      refs: [SENT.id],
      hoursAgo: 2,
    });
    await show({ mails: [SENT] });
    await press({ name: /^Waiting for others/ });
    await press({ name: /^Open .*Order 8842/ });
    await waitFor(() => expect(textOnScreen()).toBe(SENT.text), WAIT);

    await arrive({ mails: [SENT, again] });
    await act(async () => undefined);
    expect(textOnScreen()).toBe(SENT.text);
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));

    await waitFor(() => expect(textOnScreen()).toBe(again.text), WAIT);
    expect(doneMarks()).toMatchObject([{ kind: 'done', lastMailAt: SENT.at }]);
  });

  it('is put off alone, and the newer one stays', async () => {
    await show({ mails: [NORA, DANA] });
    await press({ name: /^Open Nora Vale/ });
    await waitFor(() => expect(textOnScreen()).toBe(NORA.text), WAIT);
    await arrive({ mails: [NORA, DANA, NORA_AGAIN] });
    await screen.findByRole('button', { name: 'Open Nora Vale: The second invoice' }, WAIT);

    fireEvent.click(screen.getByRole('button', { name: 'Later' }));

    await waitFor(() => expect(textOnScreen()).toBe(NORA_AGAIN.text), WAIT);
    expect(doneMarks()).toMatchObject([
      { kind: 'later', rowHash: await talkHash(), lastMailAt: NORA.at },
    ]);
  });

  it('closes when it is gone for another reason, and marks nothing', async () => {
    await show({ mails: [NORA, DANA] });
    await press({ name: /^Open Nora Vale/ });
    await waitFor(() => expect(textOnScreen()).toBe(NORA.text), WAIT);

    await arrive({ mails: [DANA] });

    await waitFor(() => expect(textOnScreen()).toBeNull(), WAIT);
    screen.getByRole('button', { name: /^Open Dana Ortiz/ });
    fireEvent.keyDown(window, { key: 'e', code: 'KeyE' });
    await act(async () => undefined);
    expect(doneMarks()).toEqual([]);
  });

  it('gives its place to the next one after Done, which then stays', async () => {
    await show({ mails: [NORA, DANA] });
    await press({ name: /^Open Nora Vale/ });
    await waitFor(() => expect(textOnScreen()).toBe(NORA.text), WAIT);
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(textOnScreen()).toBe(DANA.text), WAIT);

    await arrive({
      mails: [
        NORA,
        DANA,
        mailOf({
          uid: 9,
          name: 'Nora Vale',
          subject: 'A call',
          text: 'Can you call?',
          hoursAgo: 0.5,
        }),
      ],
    });

    await screen.findByRole('button', { name: 'Open Nora Vale: A call' }, WAIT);
    expect(textOnScreen()).toBe(DANA.text);
  });

  it('is read when it takes the place of the one that is done', async () => {
    await show({ mails: [NORA, DANA] });
    await press({ name: /^Open Nora Vale/ });
    await waitFor(() => expect(textOnScreen()).toBe(NORA.text), WAIT);

    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(textOnScreen()).toBe(DANA.text), WAIT);
    await strike('Escape');

    await screen.findByRole('button', { name: /^Open Dana Ortiz/ }, WAIT);
    await waitFor(() => expect(screen.queryByLabelText('Not opened yet')).toBeNull(), WAIT);
  });

  it('shows the same dot in a group and beside an open mail until it is opened', async () => {
    const dottedNames = () =>
      screen
        .queryAllByRole('img', { name: 'Not opened yet' })
        .map((dot) => dot.closest('[data-row]')?.getAttribute('data-row'));
    const [first, second, third] = FIVE.slice(0, 3).map(({ from, subject }) => {
      return `Open ${from.name}: ${subject}`;
    });
    await show({ mails: FIVE.slice(0, 3) });
    await press({ name: /Notices/ });
    await waitFor(() => expect(dottedNames()).toEqual([first, second, third]), WAIT);

    await press({ name: new RegExp(`^${first}`) });
    await waitFor(() => expect(textOnScreen()).toBe('The terms number 21.'), WAIT);
    await waitFor(() => expect(dottedNames()).toEqual([second, third]), WAIT);

    await strike('Escape');
    await waitFor(() => expect(textOnScreen()).toBeNull(), WAIT);
    expect(dottedNames()).toEqual([second, third]);
  });

  it('moves with J and K from where it now is', async () => {
    await show({ mails: [NORA, DANA] });
    await press({ name: /^Open Dana Ortiz/ });
    await waitFor(() => expect(textOnScreen()).toBe(DANA.text), WAIT);
    await arrive({ mails: [NORA_AGAIN, NORA, DANA] });
    await screen.findByRole('button', { name: 'Open Nora Vale: The second invoice' }, WAIT);
    expect(textOnScreen()).toBe(DANA.text);

    fireEvent.keyDown(window, { key: 'k', code: 'KeyK' });
    await waitFor(() => expect(textOnScreen()).toBe(NORA_AGAIN.text), WAIT);
    fireEvent.keyDown(window, { key: 'j', code: 'KeyJ' });
    await waitFor(() => expect(textOnScreen()).toBe(DANA.text), WAIT);
  });

  it('takes one newsletter and leaves the others', async () => {
    await show({ mails: NEWS });
    await press({ name: /^Newsletters/ });
    await press({ name: /^Open Northwind Weekly: Weekly 12/ });
    await waitFor(() => expect(textOnScreen()).toBe('What happened in week 12.'), WAIT);

    fireEvent.click(screen.getByRole('button', { name: 'Done' }));

    await waitFor(() => expect(textOnScreen()).toBe('What happened in week 13.'), WAIT);
    screen.getByRole('button', { name: /Weekly 11/ });
    expect(screen.queryByRole('button', { name: /Weekly 12/ })).toBeNull();
  });
});

describe('the place in the list', () => {
  it('is kept when the mail there is done', async () => {
    await show({ mails: [LEE, DANA, NORA] });
    await screen.findByRole('button', { name: /^Open Lee Marsh/ }, WAIT);

    await strike('j', 'j', 'e');
    await waitFor(() => expect(rowNames()).toHaveLength(2), WAIT);
    await strike('Enter');

    await waitFor(() => expect(textOnScreen()).toBe(NORA.text), WAIT);
  });

  it('is lost when the mail there goes away by itself, so no other is marked', async () => {
    await show({ mails: [LEE, DANA, NORA] });
    await screen.findByRole('button', { name: /^Open Lee Marsh/ }, WAIT);
    await strike('j', 'j');

    await arrive({ mails: [LEE, NORA] });
    await waitFor(() => expect(rowNames()).toHaveLength(2), WAIT);
    await strike('e');

    expect(doneMarks()).toEqual([]);
  });

  it('is the mail that was read last, on the way back', async () => {
    await show({ mails: [LEE, DANA, NORA] });
    await press({ name: /^Open Dana Ortiz/ });
    await waitFor(() => expect(textOnScreen()).toBe(DANA.text), WAIT);

    await strike('Escape');
    await screen.findByRole('button', { name: /^Open Nora Vale/ }, WAIT);
    await strike('j', 'Enter');

    await waitFor(() => expect(textOnScreen()).toBe(NORA.text), WAIT);
  });

  it('comes into sight at each step, on the page and beside a mail', async () => {
    const seen: Array<string> = [];
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(function (
      this: Element,
    ) {
      seen.push(this.textContent ?? '');
    });
    await show({ mails: [LEE, DANA, NORA] });
    await screen.findByRole('button', { name: /^Open Lee Marsh/ }, WAIT);

    await strike('j', 'j');
    await waitFor(() => expect(seen.at(-1)).toContain('Dana Ortiz'), WAIT);
    await strike('Enter', 'j');
    await waitFor(() => expect(textOnScreen()).toBe(NORA.text), WAIT);
    await waitFor(() => expect(seen.at(-1)).toContain('Nora Vale'), WAIT);
    scroll.mockRestore();
  });

  it('takes no other mail after a Done that failed, when that mail leaves by itself', async () => {
    const mark = useAppStore.getState().markMailRow;
    await show({ mails: [LEE, DANA] });
    await screen.findByRole('button', { name: /^Open Lee Marsh/ }, WAIT);
    useAppStore.setState({
      markMailRow: async () => ({ isOk: false, error: 'disk full' }),
    });
    await strike('j', 'e');
    useAppStore.setState({ markMailRow: mark });
    const [first] = rowNames();
    const left = first?.includes('Lee Marsh') === true ? DANA : LEE;

    await arrive({ mails: [left] });
    await waitFor(() => expect(rowNames()).toHaveLength(1), WAIT);
    await strike('e');

    expect(rowNames()).toHaveLength(1);
    expect(doneMarks()).toEqual([]);
  });

  it('is never on a mail the group does not show', async () => {
    await show({ mails: FIVE });
    await press({ name: /Notices/ });
    await waitFor(() => expect(rowNames()).toHaveLength(3), WAIT);

    await strike('j', 'j', 'j', 'j', 'j', 'Enter');
    await waitFor(() => expect(textOnScreen()).toBe('The terms number 23.'), WAIT);
    await strike('Escape');
    await press({ name: /^Show all 5/ });
    await strike('j', 'j', 'j', 'Enter');

    await waitFor(() => expect(textOnScreen()).toBe('The terms number 25.'), WAIT);
  });
});

describe('a search with no result', () => {
  it('says so, and never that nothing needs you', async () => {
    await show({ mails: [LEE, DANA] });
    await press({ name: /^Search/ });
    const box = await screen.findByRole('searchbox', { name: /^Search mail/ }, WAIT);

    fireEvent.change(box, { target: { value: 'zzzz' } });

    await screen.findByText('No mail matches', undefined, WAIT);
    expect(screen.queryByText('Nothing needs you')).toBeNull();
    fireEvent.change(box, { target: { value: 'dana' } });
    await screen.findByRole('button', { name: /^Open Dana Ortiz/ }, WAIT);
    expect(screen.queryByText('No mail matches')).toBeNull();
  });

  it('shows what it found alone', async () => {
    await show({ mails: [LEE, TERMS] });
    await press({ name: /^Search/ });
    const box = await screen.findByRole('searchbox', { name: /^Search mail/ }, WAIT);

    fireEvent.change(box, { target: { value: 'cascadia' } });

    await screen.findByRole('button', { name: /Notices/ }, WAIT);
    expect(screen.queryByText('Nothing needs you')).toBeNull();
  });
});

describe('a search that finds mail in closed groups', () => {
  type SearchParams = { readonly words: string };

  const search = async ({ words }: SearchParams) => {
    const box = await screen.findByRole('searchbox', { name: /^Search mail/ }, WAIT);
    fireEvent.change(box, { target: { value: words } });
  };

  it('opens each one, also under a folded title, and J reaches them', async () => {
    await useAppStore.getState().hideMail({ kind: 'zone', value: 'away' });
    await show({ mails: [LEE, ...FIVE, ...NEWS] });
    await screen.findByRole('button', { name: /^Open Lee Marsh/ }, WAIT);
    expect(rowNames()).toHaveLength(1);
    await press({ name: /^Search/ });

    await search({ words: 'example' });
    await waitFor(() => expect(rowNames()).toHaveLength(7), WAIT);
    await search({ words: 'terms 25' });

    await waitFor(() => expect(rowNames()).toEqual(['Open Cascadia 25: Terms 25']), WAIT);
    await strike('j', 'Enter');
    await waitFor(() => expect(textOnScreen()).toBe('The terms number 25.'), WAIT);
  });

  it('shows three of many, then all, and closes one that is pressed', async () => {
    await show({ mails: FIVE });
    await press({ name: /^Search/ });
    await search({ words: 'cascadia' });
    await waitFor(() => expect(rowNames()).toHaveLength(3), WAIT);

    await press({ name: /^Show all 5/ });
    expect(rowNames()).toHaveLength(5);
    await press({ name: /Notices/ });
    expect(rowNames()).toHaveLength(0);
    await press({ name: /Notices/ });
    expect(rowNames()).toHaveLength(5);
  });

  it('leaves the groups as they were when it ends', async () => {
    await useAppStore.getState().hideMail({ kind: 'zone', value: 'away' });
    await show({ mails: FIVE });
    await press({ name: /^Search/ });
    await search({ words: 'cascadia' });
    await waitFor(() => expect(rowNames()).toHaveLength(3), WAIT);
    await press({ name: /^Put away/ });
    expect(rowNames()).toHaveLength(0);

    await search({ words: '' });

    expect(rowNames()).toHaveLength(0);
    expect(useAppStore.getState().mailHides).toMatchObject([{ kind: 'zone', value: 'away' }]);
    await press({ name: /^Put away/ });
    await screen.findByRole('button', { name: /Notices/ }, WAIT);
    expect(rowNames()).toHaveLength(0);
  });
});
