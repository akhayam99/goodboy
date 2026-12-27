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
import {
  brandId,
  type IntegrationBinding,
  type IntegrationBindingId,
  type IntegrationCredential,
  type IntegrationCredentialId,
  type IsoDateTime,
  type WorkspaceId,
} from '@goodboy/types';
import { aWorkspace } from '@goodboy/types/testing';
import {
  insertWorkspace,
  upsertIntegrationBinding,
  upsertIntegrationCredential,
} from '@goodboy/db';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  storySqlite,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { ConnectTool } from '../../ConnectTool';

const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'harborline' });
const CREDENTIAL_ID = brandId<IntegrationCredentialId>({ value: 'cred-gitlab' });
const AT = brandId<IsoDateTime>({ value: '2026-11-01T09:00:00.000Z' });
const TOKEN = 'glpat-stand-in-0001';

const PROOF = {
  user: { id: 7, username: 'platform-lead', name: 'Platform Lead' },
  scopes: ['read_api'],
  expiresAt: '2027-12-12',
  projectCount: 14,
  knownProject: 'payments-api',
  issueCount: 3,
  issues: [
    {
      reference: 'northwind/payments-api#212',
      title: 'Retried webhooks post a second credit',
    },
  ],
};

const HELD: IntegrationBinding = {
  id: brandId<IntegrationBindingId>({ value: 'binding-gitlab' }),
  workspaceId: WORKSPACE_ID,
  projectId: null,
  credentialId: CREDENTIAL_ID,
  createdAt: AT,
  updatedAt: AT,
  provider: 'gitlab',
  config: {
    userName: 'Platform Lead',
    userId: '7',
    username: 'platform-lead',
    host: 'https://gitlab.com',
  },
};

const SAVED: IntegrationCredential = {
  id: CREDENTIAL_ID,
  provider: 'gitlab',
  label: 'Platform Lead',
  account: 'https://gitlab.northwind.dev',
  createdAt: AT,
  updatedAt: AT,
};

type ShowParams = {
  readonly need?: 'read' | 'write';
};

type RefusalParams = {
  readonly failureKind: string;
  readonly retryAfterSeconds?: number;
};

const onDone = vi.fn();
const onClose = vi.fn();

let useAppStore: StoryStore;

const show = ({ need = 'read' }: ShowParams = {}) =>
  render(
    <ConnectTool
      workspaceId={WORKSPACE_ID}
      tool="gitlab"
      need={need}
      onDone={onDone}
      onClose={onClose}
    />,
  );

const frame = (): HTMLElement => screen.getByRole('region', { name: 'Connect GitLab' });

const paste = (text: string): void => {
  fireEvent.paste(frame(), { clipboardData: { getData: () => text } });
};

const callsOf = (command: string) =>
  storySpies.tauriInvoke.mock.calls.filter(([name]) => name === command);

const refusal =
  ({ failureKind, ...rest }: RefusalParams) =>
  () =>
    Promise.reject({ kind: 'http', message: `host said ${TOKEN}`, failureKind, ...rest });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  await insertWorkspace({
    db: storySqlite(),
    workspace: aWorkspace({ id: WORKSPACE_ID, name: 'Harborline' }),
  });
  onDone.mockClear();
  onClose.mockClear();
  stubStoryInvoke({ gitlab_token_proof: PROOF, gitlab_connect: null, open_url: null });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

describe('GitlabConnect', () => {
  it('opens the page with the name and the smallest right, and asks for more only on request', async () => {
    show();
    screen.getByText('read_api');
    fireEvent.click(screen.getByRole('button', { name: 'Let it open merge requests too' }));
    screen.getByText('api');
    fireEvent.click(screen.getByRole('button', { name: 'Open GitLab' }));

    await waitFor(() =>
      expect(JSON.stringify(storySpies.tauriInvoke.mock.calls)).toContain(
        'https://gitlab.com/-/user_settings/personal_access_tokens?name=Goodboy&scopes=api',
      ),
    );
    expect(document.activeElement).toBe(screen.getByLabelText('token'));
  });

  it('checks a paste at once, saves after the proof and shows who, what and until when', async () => {
    show();
    paste(`  ${TOKEN}\n`);

    await screen.findByText('Checked and saved');
    screen.getByText('platform-lead');
    screen.getByText('14 projects, payments-api is one of them');
    screen.getByText("Can't open merge requests yet");
    screen.getByText('Ends on Dec 12, 2027. You hear about it a week before.');
    expect(callsOf('gitlab_token_proof')[0]?.[1]).toMatchObject({
      host: 'https://gitlab.com',
      token: TOKEN,
    });
    const saved = useAppStore.getState().workspaceIntegrations[WORKSPACE_ID]?.[0];
    expect(saved?.config).toMatchObject({ scopes: ['read_api'], endsAt: '2027-12-12' });
  });

  it('gives the token to the host and to the keychain, and keeps it nowhere else', async () => {
    show();
    paste(TOKEN);
    await screen.findByText('Checked and saved');

    const holders = storySpies.tauriInvoke.mock.calls
      .filter((call) => JSON.stringify(call).includes(TOKEN))
      .map(([command]) => command);
    expect(holders).toEqual(['gitlab_token_proof', 'gitlab_connect']);
    expect(JSON.stringify(useAppStore.getState())).not.toContain(TOKEN);
    expect(document.body.innerHTML).not.toContain(TOKEN);
    const rows = await rowsOf({
      sql: 'SELECT * FROM integration_bindings, integration_credentials',
    });
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows)).not.toContain(TOKEN);
  });

  it('folds by itself a moment after the proof', async () => {
    show();
    paste(TOKEN);
    await screen.findByText('Checked and saved');
    expect(onDone).not.toHaveBeenCalled();
    await waitFor(() => expect(onDone).toHaveBeenCalledOnce(), { timeout: 2500 });
  });

  it('knows a token of another host before it leaves the Mac', async () => {
    show();
    paste('ghp_stand_in');

    await screen.findByText("This isn't a GitLab token");
    screen.getByText('It starts with ghp, so it is from GitHub.');
    expect(callsOf('gitlab_token_proof')).toHaveLength(0);
  });

  it('never shows what the host wrote when it refuses the token', async () => {
    stubStoryInvoke({ gitlab_token_proof: refusal({ failureKind: 'bad_credentials' }) });
    show();
    paste(TOKEN);

    await screen.findByText("GitLab doesn't know this token");
    screen.getByRole('button', { name: 'Open GitLab' });
    expect(frame().textContent).not.toContain(TOKEN);
    expect(callsOf('gitlab_connect')).toHaveLength(0);
  });

  it('keeps the token and tries again when nobody answers', async () => {
    stubStoryInvoke({
      gitlab_token_proof: refusal({ failureKind: 'network' }),
      gitlab_connect: null,
    });
    show();
    paste(TOKEN);
    await screen.findByText("gitlab.com didn't answer");

    stubStoryInvoke({ gitlab_token_proof: PROOF, gitlab_connect: null });
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await screen.findByText('Checked and saved');
    expect(callsOf('gitlab_token_proof').at(-1)?.[1]).toMatchObject({ token: TOKEN });
  });

  it('waits the seconds the host asks for, then tries by itself', async () => {
    vi.useFakeTimers();
    stubStoryInvoke({
      gitlab_token_proof: refusal({ failureKind: 'rate_limited', retryAfterSeconds: 2 }),
    });
    show();
    paste(TOKEN);
    await act(() => vi.advanceTimersByTimeAsync(1));
    screen.getByText('GitLab asks to wait 2 seconds');
    await act(() => vi.advanceTimersByTimeAsync(1000));
    screen.getByText('GitLab asks to wait 1 second');
    await act(() => vi.advanceTimersByTimeAsync(1000));

    expect(callsOf('gitlab_token_proof')).toHaveLength(2);
  });

  it('says the missing right, and saves a weak token only after Keep it for reading', async () => {
    show({ need: 'write' });
    paste(TOKEN);

    await screen.findByText("This token can read, but it can't open merge requests");
    screen.getByRole('button', { name: 'Open GitLab with api' });
    expect(callsOf('gitlab_connect')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Keep it for reading' }));

    await screen.findByText('Checked and saved');
    expect(callsOf('gitlab_connect')).toHaveLength(1);
  });

  it('offers no way to keep a token that can not even read', async () => {
    stubStoryInvoke({ gitlab_token_proof: { ...PROOF, scopes: ['read_user'] } });
    show();
    paste(TOKEN);

    await screen.findByText("This token can't read from GitLab");
    expect(screen.queryByRole('button', { name: 'Keep it for reading' })).toBeNull();
  });

  it('keeps the token in the field when the keychain refuses it, and tries again', async () => {
    let isLocked = true;
    stubStoryInvoke({
      gitlab_token_proof: PROOF,
      gitlab_connect: () => {
        if (isLocked) {
          throw new Error('keychain locked');
        }
        return null;
      },
    });
    show();
    paste(TOKEN);
    await screen.findByText("Couldn't save it on this Mac");
    expect(useAppStore.getState().workspaceIntegrations[WORKSPACE_ID]).toBeUndefined();

    isLocked = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await screen.findByText('Checked and saved');
    expect(callsOf('gitlab_token_proof')).toHaveLength(1);
  });

  it('drops the late answer of an older paste', async () => {
    const answers: Array<(value: unknown) => void> = [];
    stubStoryInvoke({
      gitlab_token_proof: () => new Promise((resolve) => answers.push(resolve)),
      gitlab_connect: null,
    });
    show();
    fireEvent.click(screen.getByRole('button', { name: 'I have a token' }));
    paste('glpat-old');
    await waitFor(() => expect(answers).toHaveLength(1));
    cleanup();
    show();
    paste('glpat-new');
    await waitFor(() => expect(answers).toHaveLength(2));
    await act(async () => answers[0]?.({ ...PROOF, user: { ...PROOF.user, username: 'late' } }));

    expect(screen.queryByText('late')).toBeNull();
    expect(callsOf('gitlab_connect')).toHaveLength(0);
  });

  it('closes with Escape and gives the focus back', async () => {
    render(<button type="button">Clone</button>);
    screen.getByRole('button', { name: 'Clone' }).focus();
    show();
    expect(document.activeElement).toBe(frame());
    fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });

    expect(onClose).toHaveBeenCalledOnce();
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Clone' })),
    );
  });

  it('asks the address of an own server first and points the page there', () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'My own server' }));
    fireEvent.change(screen.getByLabelText('Address of your server'), {
      target: { value: 'gitlab.example.com/' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Open GitLab' }));

    expect(JSON.stringify(storySpies.tauriInvoke.mock.calls)).toContain(
      'https://gitlab.example.com/-/user_settings/personal_access_tokens?name=Goodboy&scopes=read_api',
    );
  });

  it('sends nothing before it knows the own server, and never to gitlab.com', async () => {
    show();
    fireEvent.click(screen.getByRole('button', { name: 'My own server' }));
    const open = screen.getByRole('button', { name: 'Open GitLab' });
    expect(open.hasAttribute('disabled')).toBe(true);
    fireEvent.click(open);
    expect(callsOf('open_url')).toHaveLength(0);

    paste(TOKEN);
    const address = screen.getByLabelText('Address of your server');
    fireEvent.change(address, { target: { value: 'not a host' } });
    fireEvent.keyDown(address, { key: 'Enter' });
    vi.useFakeTimers();
    fireEvent.change(address, { target: { value: 'gitlab.exam' } });
    await act(() => vi.advanceTimersByTimeAsync(5000));
    vi.useRealTimers();
    expect(callsOf('gitlab_token_proof')).toHaveLength(0);

    fireEvent.change(address, { target: { value: 'gitlab.example.com' } });
    fireEvent.keyDown(address, { key: 'Enter' });
    await screen.findByText('Checked and saved', undefined, { timeout: 2500 });
    expect(callsOf('gitlab_token_proof').map(([, args]) => args)).toEqual([
      expect.objectContaining({ host: 'https://gitlab.example.com', token: TOKEN }),
    ]);
  });

  it('asks for the server of a saved account that does not say it', async () => {
    const unknown = { ...SAVED, account: '' };
    await upsertIntegrationCredential(storySqlite(), unknown);
    useAppStore.setState({ integrationCredentials: [unknown] });
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Use Platform Lead' }));

    const address = await screen.findByLabelText('Address of your server');
    expect(callsOf('gitlab_token_proof')).toHaveLength(0);
    fireEvent.change(address, { target: { value: 'gitlab.northwind.dev' } });
    fireEvent.keyDown(address, { key: 'Enter' });
    await screen.findByText('Checked and saved', undefined, { timeout: 2500 });
    expect(callsOf('gitlab_token_proof')[0]?.[1]).toMatchObject({
      host: 'https://gitlab.northwind.dev',
      credentialId: CREDENTIAL_ID,
    });
  });

  it('reads the clipboard only when Paste is pressed', async () => {
    const readText = vi.fn(async () => ` ${TOKEN} `);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { readText } });
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Open GitLab' }));
    fireEvent.focus(window);
    expect(readText).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Paste' }));
    await screen.findByText('Checked and saved');
    expect(callsOf('gitlab_token_proof')[0]?.[1]).toMatchObject({ token: TOKEN });
  });

  it('puts the cursor in the field when the clipboard stays closed', async () => {
    const readText = vi.fn(async () => Promise.reject(new Error('denied')));
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { readText } });
    show();
    fireEvent.click(screen.getByRole('button', { name: 'I have a token' }));
    screen.getByRole('button', { name: 'Paste' }).focus();
    fireEvent.click(screen.getByRole('button', { name: 'Paste' }));

    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('token')));
    expect(callsOf('gitlab_token_proof')).toHaveLength(0);
  });

  it('offers what this Mac already has first, and a new token as the quiet way', () => {
    useAppStore.setState({ integrationCredentials: [SAVED] });
    show();
    screen.getByText('Use a GitLab account you already have here');
    expect(screen.queryByRole('button', { name: 'Open GitLab' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Use another token' }));
    screen.getByRole('button', { name: 'Open GitLab' });
  });

  it('checks an account saved on this Mac against its own server, with no paste', async () => {
    await upsertIntegrationCredential(storySqlite(), SAVED);
    useAppStore.setState({ integrationCredentials: [SAVED] });
    show();
    fireEvent.click(screen.getByRole('button', { name: 'Use Platform Lead' }));

    await screen.findByText('Checked and saved');
    expect(callsOf('gitlab_token_proof').map(([, args]) => args)).toEqual([
      expect.objectContaining({
        credentialId: CREDENTIAL_ID,
        host: 'https://gitlab.northwind.dev',
        token: null,
      }),
    ]);
    expect(callsOf('gitlab_connect')).toHaveLength(0);
  });
});

describe('GitlabConnect over an account that broke', () => {
  beforeEach(async () => {
    await upsertIntegrationCredential(storySqlite(), SAVED);
    await upsertIntegrationBinding({ db: storySqlite(), binding: HELD });
    useAppStore.setState({
      workspaceIntegrations: { [WORKSPACE_ID]: [HELD] },
      integrationKeyChecks: { [CREDENTIAL_ID]: { status: 'refused', checkedAt: 1 } },
    });
    stubStoryInvoke({ gitlab_token_proof: PROOF, integration_binding_replace_secret: null });
  });

  it('says that the token ended and puts the new one in the same place', async () => {
    show();
    screen.getByText('GitLab no longer takes your token');
    paste(TOKEN);

    await screen.findByText('Checked and saved');
    expect(callsOf('integration_binding_replace_secret')[0]?.[1]).toMatchObject({
      credentialId: CREDENTIAL_ID,
      secret: TOKEN,
    });
    const state = useAppStore.getState();
    expect(state.workspaceIntegrations[WORKSPACE_ID]?.[0]?.id).toBe(HELD.id);
    expect(state.integrationKeyChecks[CREDENTIAL_ID]?.status).toBe('works');
  });

  it('writes nothing when the account changed while the new token was checked', async () => {
    const other = brandId<IntegrationCredentialId>({ value: 'cred-other' });
    let answer: (value: unknown) => void = () => undefined;
    stubStoryInvoke({
      gitlab_token_proof: () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
      integration_binding_replace_secret: null,
      gitlab_connect: null,
    });
    show();
    paste(TOKEN);
    await waitFor(() => expect(callsOf('gitlab_token_proof')).toHaveLength(1));
    await upsertIntegrationCredential(storySqlite(), { ...SAVED, id: other });
    await upsertIntegrationBinding({
      db: storySqlite(),
      binding: {
        ...HELD,
        credentialId: other,
        config: { ...HELD.config, userId: '9', username: 'dana-r', scopes: ['read_api'] },
      },
    });
    await act(async () => answer(PROOF));

    await screen.findByText('This account changed in the meantime');
    expect(callsOf('integration_binding_replace_secret')).toHaveLength(0);
    expect(callsOf('gitlab_connect')).toHaveLength(0);
    const rows = await rowsOf({ sql: 'SELECT credential_id FROM integration_bindings' });
    expect(rows).toEqual([{ credential_id: other }]);

    fireEvent.click(screen.getByRole('button', { name: 'Check again' }));
    await waitFor(() => expect(callsOf('gitlab_token_proof')).toHaveLength(2));
    await act(async () => answer(PROOF));
    await screen.findByText('This is platform-lead. Before it was dana-r');
    expect(callsOf('gitlab_connect')).toHaveLength(0);
  });

  it('names both people before it changes the account', async () => {
    stubStoryInvoke({
      gitlab_token_proof: { ...PROOF, user: { id: 9, username: 'dana-r', name: 'Dana R.' } },
      gitlab_connect: null,
    });
    show();
    paste(TOKEN);

    await screen.findByText('This is dana-r. Before it was platform-lead');
    expect(callsOf('gitlab_connect')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Use dana-r' }));

    await screen.findByText('Checked and saved');
    expect(callsOf('integration_binding_replace_secret')).toHaveLength(0);
    expect(useAppStore.getState().workspaceIntegrations[WORKSPACE_ID]?.[0]?.credentialId).not.toBe(
      CREDENTIAL_ID,
    );
  });

  it('closes by itself when another window repairs the account', async () => {
    show();
    act(() =>
      useAppStore.setState({
        integrationKeyChecks: { [CREDENTIAL_ID]: { status: 'works', checkedAt: 2 } },
      }),
    );
    await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
  });
});
