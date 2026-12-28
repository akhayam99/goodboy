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
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { insertWorkspace } from '@goodboy/db';
import type { WorkspaceId } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { MailConnectGuide } from './index';

const PASSWORD = 'abcdefghijklmnop';
const SPACED = 'abcd efgh ijkl mnop';

type Request = Readonly<{ address: string; host: string; port: number; password: string }>;
type ConnectArgs = { readonly request: Request };

const requests: Array<Request> = [];

let useAppStore: StoryStore;
let harborline: WorkspaceId;

const accept = ({ request }: ConnectArgs) => ({
  id: 'box-new',
  address: request.address,
  host: request.host,
  port: request.port,
  source: 'imap',
  macId: null,
  createdAt: 10,
});

type StubParams = { readonly answer?: (args: ConnectArgs) => unknown };

const stub = ({ answer = accept }: StubParams = {}) =>
  stubStoryInvoke({
    mail_connect: (args: ConnectArgs) => {
      requests.push(args.request);
      return answer(args);
    },
    mail_mac_accounts: [],
    mail_forget: undefined,
  });

type KindParams = { readonly kind: string };

const refuse = ({ kind }: KindParams) =>
  stub({ answer: () => Promise.reject({ kind, message: `from the server: ${PASSWORD}` }) });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  harborline = nextWorkspaceId();
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: harborline }) });
  requests.length = 0;
  stub();
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const guide = () => render(<MailConnectGuide workspaceId={harborline} way="ready" />);

type NameParams = { readonly name: string };

const press = ({ name }: NameParams) => fireEvent.click(screen.getByRole('button', { name }));

type FieldParams = { readonly label: string; readonly value: string };

const type = ({ label, value }: FieldParams) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

const settle = async () => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(500);
  });
};

type ToPasswordParams = { readonly address?: string };

const toPassword = ({ address = 'robin@gmail.com' }: ToPasswordParams = {}) => {
  press({ name: 'Gmail' });
  type({ label: 'Address', value: address });
  press({ name: 'Continue' });
  press({ name: 'I have one' });
};

const field = () => screen.getByLabelText<HTMLInputElement>('App password');

describe('connecting a mailbox step by step', () => {
  it('goes from the mailbox to the password and connects by itself once it is whole', async () => {
    guide();
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Gmail',
      'iCloud',
      'Fastmail',
      'Yahoo',
      'Other',
    ]);
    toPassword();

    screen.getByText('robin@gmail.com');
    screen.getByText('App password ready');
    type({ label: 'App password', value: SPACED.slice(0, 11) });
    screen.getByText('9 of 16 letters');
    await settle();
    expect(requests).toEqual([]);

    type({ label: 'App password', value: SPACED });
    await settle();

    expect(requests).toEqual([
      { address: 'robin@gmail.com', host: 'imap.gmail.com', port: 993, password: PASSWORD },
    ]);
    await vi.waitFor(() =>
      expect(useAppStore.getState().mailConnected[harborline]).toEqual({
        accountId: 'box-new',
        wasOnMac: false,
      }),
    );
    expect(useAppStore.getState().mailConnects[harborline]).toBeUndefined();
  });

  it('moves the focus to the next thing to do', () => {
    guide();
    press({ name: 'Gmail' });
    expect(document.activeElement).toBe(screen.getByLabelText('Address'));

    type({ label: 'Address', value: 'robin@gmail.com' });
    fireEvent.keyDown(screen.getByLabelText('Address'), { key: 'Enter' });
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Open Google app passwords' }),
    );

    press({ name: 'I have one' });
    expect(document.activeElement).toBe(field());
  });

  it('keeps a refused password in its field, shows it nowhere, and never sends it twice', async () => {
    refuse({ kind: 'sign_in_refused' });
    guide();
    toPassword();
    type({ label: 'App password', value: SPACED });
    await settle();

    screen.getByText('Google refused this password');
    expect(field().value).toBe(SPACED);
    expect(document.body.innerHTML).not.toContain(SPACED);
    expect(document.body.innerHTML).not.toContain(PASSWORD);
    expect(JSON.stringify(useAppStore.getState().mailConnects)).not.toContain('abcd');
    expect(await rowsOf({ sql: 'SELECT id FROM mail_accounts' })).toEqual([]);

    type({ label: 'App password', value: `${SPACED} ` });
    await settle();
    expect(requests).toHaveLength(1);

    fireEvent.keyDown(field(), { key: 'Enter' });
    await settle();
    expect(requests).toHaveLength(2);
  });

  it('retries with the same password after the network was gone', async () => {
    refuse({ kind: 'network' });
    guide();
    toPassword();
    type({ label: 'App password', value: SPACED });
    await settle();
    screen.getByText("Couldn't reach Google");

    stub();
    press({ name: 'Retry' });
    await settle();

    expect(requests.map(({ password }) => password)).toEqual([PASSWORD, PASSWORD]);
    await vi.waitFor(() => expect(useAppStore.getState().mailAccounts).toHaveLength(1));
  });

  it.each([
    ['imap_off', 'IMAP is off for this mailbox', 'App password'],
    ['org_refused', "Your organization doesn't allow this", 'Address'],
    ['keychain', "Couldn't connect the mailbox", 'App password'],
    ['host_refused', "Google can't be used safely with a password", 'App password'],
  ])('puts %s on the step it belongs to', async (kind, title, label) => {
    refuse({ kind });
    guide();
    toPassword();
    type({ label: 'App password', value: SPACED });
    await settle();

    screen.getByText(title);
    screen.getByLabelText(label);
    expect(document.body.textContent).not.toContain(PASSWORD);
  });

  it('says a work account is up to its organization, and offers Mail', () => {
    guide();
    press({ name: 'Gmail' });
    type({ label: 'Address', value: 'robin@harborline.example' });

    screen.getByText('For a work or school account, your organization decides.');
    screen.getByRole('button', { name: 'Use the mail of this Mac' });
    press({ name: 'Continue' });
    screen.getByRole('button', { name: 'Open Google app passwords' });
  });

  it('stops a Microsoft address and offers Mail', () => {
    guide();
    press({ name: 'Other' });
    type({ label: 'Address', value: 'robin@outlook.com' });

    screen.getByText('Microsoft takes no app password for mail');
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Continue' }).disabled).toBe(true);
    screen.getByRole('button', { name: 'Use the mail of this Mac' });
  });

  it('gives the reasons when the page has no app password', () => {
    guide();
    press({ name: 'Gmail' });
    type({ label: 'Address', value: 'robin@gmail.com' });
    press({ name: 'Continue' });
    expect(screen.queryByText('2-Step Verification is off')).toBeNull();

    press({ name: 'Page not available?' });

    screen.getByText('2-Step Verification is off');
    screen.getByRole('button', { name: 'Open Google security' });
    screen.getByText("It's a work or school account");
    screen.getByText('It signs in with security keys only, or has Advanced Protection');
  });

  it('proposes the server of another mailbox and comes back to it when it is wrong', async () => {
    refuse({ kind: 'network' });
    guide();
    press({ name: 'Other' });
    type({ label: 'Address', value: 'robin@harborline.example' });
    press({ name: 'Continue' });
    expect(screen.getByLabelText<HTMLInputElement>('Server').value).toBe('imap.harborline.example');
    press({ name: 'Continue' });
    type({ label: 'Password', value: 'two words' });
    await settle();
    expect(requests).toEqual([]);
    press({ name: 'Connect mailbox' });
    await settle();

    screen.getByText("Couldn't reach imap.harborline.example");
    type({ label: 'Server', value: 'mail.harborline.example' });
    type({ label: 'Port', value: '1993' });
    press({ name: 'Continue' });
    expect(screen.getByLabelText<HTMLInputElement>('Password').value).toBe('two words');
    stub();
    press({ name: 'Connect mailbox' });
    await settle();

    expect(requests.at(-1)).toEqual({
      address: 'robin@harborline.example',
      host: 'mail.harborline.example',
      port: 1993,
      password: 'two words',
    });
  });

  it('goes back to what was picked when the address changes', async () => {
    guide();
    press({ name: 'Other' });
    type({ label: 'Address', value: 'robin@gmail.com' });
    press({ name: 'Continue' });
    screen.getByRole('button', { name: 'Open Google app passwords' });

    press({ name: 'Change address' });
    type({ label: 'Address', value: 'robin@acme.example' });
    expect(
      screen.queryByText('For a work or school account, your organization decides.'),
    ).toBeNull();
    press({ name: 'Continue' });
    press({ name: 'Continue' });
    type({ label: 'Password', value: PASSWORD });
    press({ name: 'Connect mailbox' });
    await settle();

    expect(requests.map(({ host }) => host)).toEqual(['imap.acme.example']);
  });

  it('says on the server step that the name of the server is wrong', async () => {
    refuse({ kind: 'refused' });
    guide();
    press({ name: 'Other' });
    type({ label: 'Address', value: 'robin@acme.example' });
    press({ name: 'Continue' });
    type({ label: 'Server', value: 'imap.acme.example:993' });
    press({ name: 'Continue' });
    type({ label: 'Password', value: 'two words' });
    press({ name: 'Connect mailbox' });
    await settle();

    screen.getByText("This isn't the name of a server");
    expect(screen.getByLabelText<HTMLInputElement>('Server').value).toBe('imap.acme.example:993');
  });

  it('still says why it was refused after it was left, and never the password', async () => {
    let answer: () => void = () => undefined;
    stub({
      answer: () =>
        new Promise((_resolve, reject) => {
          answer = () => reject({ kind: 'sign_in_refused', message: PASSWORD });
        }),
    });
    const view = guide();
    toPassword();
    type({ label: 'App password', value: SPACED });
    await settle();
    view.unmount();
    answer();
    await settle();
    guide();

    screen.getByText('Google refused this password');
    expect(field().value).toBe('');
    expect(JSON.stringify(useAppStore.getState().mailConnects)).not.toContain('abcd');
  });

  it('puts the focus on the first mailbox after Change mailbox', () => {
    guide();
    expect(document.activeElement).toBe(document.body);
    press({ name: 'Gmail' });
    press({ name: 'Change mailbox' });

    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Gmail' }));
  });

  it('keeps the step when it is left, and never the password', () => {
    const view = guide();
    toPassword();
    type({ label: 'App password', value: 'abcd' });
    view.unmount();
    guide();

    screen.getByText('robin@gmail.com');
    expect(field().value).toBe('');
  });

  it('drops the password when the address changes', () => {
    guide();
    toPassword();
    type({ label: 'App password', value: 'abcd' });
    press({ name: 'Change address' });
    type({ label: 'Address', value: 'dana@gmail.com' });
    press({ name: 'Continue' });
    press({ name: 'I have one' });

    expect(field().value).toBe('');
  });
});
