// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { brandId } from '@goodboy/types';
import type {
  CalendarSource,
  CalendarSourceId,
  GhTokenStatus,
  IntegrationBindingId,
  IntegrationCredentialId,
  IsoDateTime,
  MailAccount,
  MailAccountId,
  MailList,
  ProviderConnectionState,
  ProjectId,
  ProviderId,
  Workspace,
  WorkspaceId,
} from '@goodboy/types';
import { aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { MailInbox } from '../../../../store/slices/mail/state';
import { useConnectionsRefresh } from '../../hooks/useConnectionsRefresh';
import { useToolChecks } from '../../hooks/useToolChecks';
import { connectionsAttentionOf } from '../../model/connectionsAttentionOf';
import { ConnectionsFocusView } from '../ConnectionsStudio/ConnectionsFocusView';

const WORKSPACE = aWorkspace({ name: 'Harborline' });
const AT = brandId<IsoDateTime>({ value: '2026-11-15T10:00:00.000Z' });
const LINEAR_KEY = brandId<IntegrationCredentialId>({ value: 'cred-linear' });

type ProviderParams = {
  readonly id: ProviderId;
  readonly label: string;
  readonly connection: ProviderConnectionState;
};

const aProvider = ({ id, label, connection }: ProviderParams) => ({
  id,
  binary: id,
  capabilities: { models: [] },
  connection,
  version: '99.0.0',
  identity: connection === 'connected' ? 'mara.quint@harborline.dev' : null,
  label,
  error: null,
  docsUrl: 'https://docs.harborline.test',
});

type KeyParams = {
  readonly hasKey: boolean;
  readonly keyAnswer?: () => unknown;
  readonly answers?: Parameters<typeof stubStoryInvoke>[0];
};

const GITHUB: GhTokenStatus = { mode: 'gh-cli', available: true, user: 'harborline-bot' };

type CliParams = {
  readonly id: string;
};

const cliStatus = ({ id }: CliParams) => ({
  id,
  binary: id,
  available: true,
  version: '99.0.0',
  error: null,
});

const seed = ({ hasKey, keyAnswer = () => hasKey, answers = {} }: KeyParams) => {
  stubStoryInvoke({
    db_select: [],
    db_execute: null,
    integration_credential_has_secret: keyAnswer,
    linear_validate_connection: { id: 'u-1', name: 'Mara Quint' },
    gh_status: GITHUB,
    refresh_provider_status: () => cliStatus({ id: 'anthropic' }),
    refresh_cursor_status: () => cliStatus({ id: 'cursor' }),
    refresh_codex_status: () => cliStatus({ id: 'codex' }),
    refresh_gemini_status: () => cliStatus({ id: 'gemini' }),
    refresh_copilot_status: () => cliStatus({ id: 'copilot' }),
    refresh_opencode_status: () => cliStatus({ id: 'opencode' }),
    check_provider_auth: {
      state: 'connected',
      identity: 'mara.quint@harborline.dev',
      verified: true,
    },
    log_provider_standing: null,
    ...answers,
  });
  useAppStore.setState({
    workspaces: [WORKSPACE],
    currentWorkspaceId: WORKSPACE.id,
    providers: [
      aProvider({ id: 'anthropic', label: 'Claude', connection: 'connected' }),
      aProvider({ id: 'gemini', label: 'Gemini', connection: 'missing' }),
    ],
    githubWorkspaceStatus: { [WORKSPACE.id]: GITHUB },
    workspaceIntegrations: {
      [WORKSPACE.id]: [
        {
          id: brandId<IntegrationBindingId>({ value: 'linear-harborline' }),
          workspaceId: WORKSPACE.id,
          projectId: null,
          provider: 'linear',
          config: { workspaceUrlKey: 'harborline', viewerUserId: 'u-1', viewerName: 'Mara Quint' },
          credentialId: LINEAR_KEY,
          createdAt: AT,
          updatedAt: AT,
        },
      ],
    },
  });
};

type InboxParams = Pick<MailList, 'failedAccounts'>;

const inboxWith = ({ failedAccounts }: InboxParams): MailInbox => ({
  list: {
    items: [],
    failedAccounts,
    sentMissing: [],
    isCut: false,
    isPartial: false,
    missed: 0,
    isWaking: false,
    isBusy: false,
    waitMs: 0,
    listedAt: null,
  },
  readAt: 10,
  error: null,
  isStopped: false,
});

type RenderParams = {
  readonly workspace: Workspace | null;
};

const renderAccounts = ({ workspace }: RenderParams) =>
  render(<ConnectionsFocusView currentWorkspace={workspace} focus={null} />);

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

describe('ConnectionsIndex', () => {
  it('shows every account on one page, in fixed groups, with no tabs', async () => {
    seed({ hasKey: true });
    useAppStore.setState({ mailAccounts: [], loadMailAccounts: async () => undefined });
    renderAccounts({ workspace: WORKSPACE });

    await screen.findByRole('heading', { name: 'Accounts' });
    screen.getByRole('button', { name: 'Help' });
    expect(screen.queryByRole('tab')).toBeNull();
    expect(
      [...document.querySelectorAll('[data-connections-group]')].map((group) =>
        group.getAttribute('aria-label'),
      ),
    ).toEqual(['Agents', 'Code and tasks', 'Calendars', 'Mail', 'Fido']);
    const agents = screen.getByRole('region', { name: 'Agents' });
    within(agents).getByRole('button', { name: 'Claude, Works' });
    within(agents).getByText('mara.quint@harborline.dev');
    within(agents).getByText('No usage yet');
    const tools = screen.getByRole('region', { name: 'Code and tasks' });
    within(tools).getByText('for Harborline');
    within(tools).getByText('harborline-bot');
    within(tools).getByRole('button', { name: 'GitHub, Works' });
    await within(tools).findByRole('button', { name: 'Linear, Works' });
    expect(
      within(within(tools).getByRole('group', { name: 'Also connects to' })).getAllByRole('button'),
    ).toHaveLength(5);
  });

  it('opens Add an agent in the page and closes it again', async () => {
    seed({ hasKey: true });
    renderAccounts({ workspace: WORKSPACE });
    expect(screen.queryByRole('region', { name: 'Add an agent' })).toBeNull();

    fireEvent.click(await screen.findByRole('button', { name: 'Add an agent' }));
    const panel = screen.getByRole('region', { name: 'Add an agent' });
    fireEvent.click(within(panel).getByRole('button', { name: /^Coding agents/ }));
    fireEvent.click(within(panel).getByRole('button', { name: 'Add Gemini' }));

    expect(useAppStore.getState().appStudio).toEqual({
      kind: 'connections',
      focus: { kind: 'provider', provider: 'gemini', action: 'install' },
    });
  });

  it('repairs a missing key under its own row, and the row keeps its place', async () => {
    seed({ hasKey: false });
    renderAccounts({ workspace: WORKSPACE });

    const tools = await screen.findByRole('region', { name: 'Code and tasks' });
    await within(tools).findByRole('button', { name: 'Linear, Key missing' });
    const placesOf = () =>
      [...tools.querySelectorAll('[data-connection-row]')].map((row) =>
        row.getAttribute('data-connection-row'),
      );
    expect(placesOf()).toEqual(['github', 'linear']);
    expect(connectionsAttentionOf({ state: useAppStore.getState(), nowMs: Date.now() })).toBe(
      'Linear: Key missing',
    );

    fireEvent.click(within(tools).getByRole('button', { name: 'Renew' }));
    const frame = within(tools).getByRole('region', { name: 'Connect Linear' });
    within(frame).getByRole('button', { name: 'Open Linear' });
    expect(placesOf()).toEqual(['github', 'linear']);
    expect(useAppStore.getState().appStudio).toBeNull();

    fireEvent.click(within(tools).getByRole('button', { name: 'Close' }));
    expect(within(tools).queryByRole('region', { name: 'Connect Linear' })).toBeNull();
  });

  it('opens the frame of a new tool in the page', async () => {
    seed({ hasKey: true });
    renderAccounts({ workspace: WORKSPACE });

    fireEvent.click(await screen.findByRole('button', { name: 'Connect Jira' }));

    screen.getByRole('region', { name: 'Connect Jira' });
    expect(screen.queryByRole('button', { name: 'Connect Jira' })).toBeNull();
    expect(useAppStore.getState().appStudio).toBeNull();
  });

  it('says how to connect tools when no workspace is open', async () => {
    seed({ hasKey: true });
    renderAccounts({ workspace: null });

    const tools = await screen.findByRole('region', { name: 'Code and tasks' });
    within(tools).getByText('Open a workspace to connect tools.');
    expect(within(tools).queryAllByRole('button')).toHaveLength(0);
  });

  it('asks a signed out agent to sign in from its row', async () => {
    seed({ hasKey: true });
    useAppStore.setState({
      providers: [
        {
          ...aProvider({ id: 'anthropic', label: 'Claude', connection: 'installed_disconnected' }),
          standing: 'signed_out',
        },
      ],
    });
    renderAccounts({ workspace: WORKSPACE });

    const agents = await screen.findByRole('region', { name: 'Agents' });
    within(agents).getByRole('button', { name: 'Claude, Signed out' });
    fireEvent.click(within(agents).getByRole('button', { name: 'Sign in' }));
    expect(useAppStore.getState().appStudio).toMatchObject({
      focus: { provider: 'anthropic', action: 'login' },
    });
  });

  it('updates an old agent from its row, and a failed update keeps the button and the reason', async () => {
    seed({ hasKey: true });
    const updateProviderCli = vi.fn(async () => undefined);
    useAppStore.setState({
      updateProviderCli,
      providers: [
        {
          ...aProvider({ id: 'anthropic', label: 'Claude', connection: 'connected' }),
          version: '0.0.1',
        },
      ],
    });
    renderAccounts({ workspace: WORKSPACE });

    const agents = await screen.findByRole('region', { name: 'Agents' });
    within(agents).getByRole('button', { name: 'Claude, Update needed' });
    fireEvent.click(within(agents).getByRole('button', { name: 'Update' }));
    expect(updateProviderCli).toHaveBeenCalledWith('anthropic');

    act(() =>
      useAppStore.setState((state) => ({
        providerLifecycle: {
          ...state.providerLifecycle,
          anthropic: { ...state.providerLifecycle.anthropic, action: 'update', phase: 'error' },
        },
      })),
    );
    within(agents).getByText("The update didn't finish.");
    within(agents).getByRole('button', { name: 'Update' });
  });

  it('offers to connect a mailbox while none is', async () => {
    seed({ hasKey: true });
    useAppStore.setState({ mailAccounts: [], loadMailAccounts: async () => undefined });
    renderAccounts({ workspace: WORKSPACE });

    const mail = await screen.findByRole('region', { name: 'Mail' });
    within(mail).getByText('See what needs you in your mail.');
    expect(within(mail).getAllByRole('button').length).toBeGreaterThan(0);
  });

  it('leaves a tool bound only to a project under Also connects to, as its page does', async () => {
    seed({ hasKey: true });
    useAppStore.setState((state) => ({
      workspaceIntegrations: {
        [WORKSPACE.id]: (state.workspaceIntegrations[WORKSPACE.id] ?? []).map((binding) => ({
          ...binding,
          projectId: brandId<ProjectId>({ value: 'project-ledger-core' }),
        })),
      },
    }));
    renderAccounts({ workspace: WORKSPACE });

    const setup = await screen.findByRole('group', { name: 'Also connects to' });
    expect(within(setup).getAllByRole('button')).toHaveLength(6);
    expect(connectionsAttentionOf({ state: useAppStore.getState(), nowMs: Date.now() })).toBeNull();
  });

  it('asks for a first provider when nothing is set up', async () => {
    seed({ hasKey: true });
    useAppStore.setState({
      providers: [aProvider({ id: 'anthropic', label: 'Claude', connection: 'missing' })],
    });
    renderAccounts({ workspace: WORKSPACE });

    await screen.findByText('Connect an agent to start a session');
  });

  it('checks every tool again from the refresh button', async () => {
    seed({ hasKey: true });
    renderAccounts({ workspace: WORKSPACE });
    const tools = await screen.findByRole('region', { name: 'Code and tasks' });
    await within(tools).findByRole('button', { name: 'Linear, Works' });
    await waitFor(() =>
      expect(
        storySpies.tauriInvoke.mock.calls.filter(
          ([command]) => command === 'integration_credential_has_secret',
        ).length,
      ).toBeGreaterThan(0),
    );
    const before = storySpies.tauriInvoke.mock.calls.filter(
      ([command]) => command === 'integration_credential_has_secret',
    ).length;

    fireEvent.click(screen.getByRole('button', { name: 'Refresh accounts' }));

    await waitFor(() =>
      expect(
        storySpies.tauriInvoke.mock.calls.filter(
          ([command]) => command === 'integration_credential_has_secret',
        ).length,
      ).toBe(before + 1),
    );
  });

  it('clears a failed automatic check once Refresh checks the tools again', async () => {
    const answers = [Promise.reject(new Error('keychain locked')), Promise.resolve(true)];
    seed({ hasKey: true, keyAnswer: () => answers.shift() });
    const { result } = renderHook(() => ({
      refresh: useConnectionsRefresh({ workspaceId: WORKSPACE.id }),
      checkError: useToolChecks({ workspaceId: WORKSPACE.id }),
    }));
    await waitFor(() => expect(result.current.checkError).toBe('keychain locked'));

    act(() => result.current.refresh.refresh());

    await waitFor(() => expect(result.current.refresh.isRefreshing).toBe(false));
    expect(result.current.refresh.error ?? result.current.checkError).toBeNull();
  });

  it('shows the check result of the open workspace, not a late one of the workspace before', async () => {
    seed({ hasKey: true });
    const northwind = aWorkspace({ name: 'Northwind' });
    const answers: Array<(reason: Error) => void> = [];
    stubStoryInvoke({
      integration_credential_has_secret: () =>
        new Promise<boolean>((_resolve, reject) => {
          answers.push(reject);
        }),
    });
    const { result, rerender } = renderHook(
      ({ workspaceId }: { readonly workspaceId: WorkspaceId }) => useToolChecks({ workspaceId }),
      { initialProps: { workspaceId: WORKSPACE.id } },
    );

    rerender({ workspaceId: northwind.id });
    answers[0]?.(new Error('keychain locked'));

    await waitFor(() =>
      expect(useAppStore.getState().toolCheckErrors[WORKSPACE.id]).toBe('keychain locked'),
    );
    expect(result.current).toBeNull();
  });

  it('says when a mailbox was refused and connects it again from its row', async () => {
    seed({ hasKey: true });
    const box: MailAccount = {
      id: brandId<MailAccountId>({ value: 'box-work' }),
      address: 'mara.quint@gmail.com',
      host: 'imap.gmail.com',
      port: 993,
      source: 'imap',
      macId: null,
      createdAt: 10,
    };
    useAppStore.setState({
      mailAccounts: [box],
      loadMailAccounts: async () => undefined,
      mailInboxes: { [WORKSPACE.id]: inboxWith({ failedAccounts: [] }) },
    });
    renderAccounts({ workspace: WORKSPACE });
    const mail = await screen.findByRole('region', { name: 'Mail' });
    within(mail).getByRole('button', { name: `${box.address}, Connected` });

    act(() =>
      useAppStore.setState({
        mailInboxes: {
          [WORKSPACE.id]: inboxWith({
            failedAccounts: [{ accountId: box.id, kind: 'sign_in_refused', message: 'refused' }],
          }),
        },
      }),
    );
    within(mail).getByRole('button', { name: `${box.address}, Password refused` });
    fireEvent.click(within(mail).getByRole('button', { name: `Connect again, ${box.address}` }));

    const guide = within(await within(mail).findByRole('region', { name: 'Connect Gmail' }));
    guide.getByText(box.address);
    fireEvent.click(within(mail).getByRole('button', { name: 'Close' }));
    expect(within(mail).queryByRole('region', { name: 'Connect Gmail' })).toBeNull();
    within(mail).getByRole('button', { name: `Connect again, ${box.address}` });
  });

  it('says when a calendar could not be read and reads it again from its row', async () => {
    seed({
      hasKey: true,
      answers: { calendar_list_events: { items: [], failedSources: [] } },
    });
    const source: CalendarSource = {
      id: brandId<CalendarSourceId>({ value: 'calendar-team' }),
      kind: 'ics',
      label: 'Team',
      host: 'calendar.harborline.dev',
      createdAt: 10,
    };
    useAppStore.setState({
      calendarSources: [source],
      loadCalendarSources: async () => undefined,
      calendarDay: {
        range: { from: 0, to: 1 },
        events: [],
        cancelled: [],
        hiddenCount: 0,
        failedSources: [{ sourceId: source.id, kind: 'fetch', message: 'timed out' }],
      },
    });
    renderAccounts({ workspace: WORKSPACE });
    const calendars = await screen.findByRole('region', { name: 'Calendars' });
    within(calendars).getByRole('button', { name: /, Couldn't read it$/ });

    fireEvent.click(within(calendars).getByRole('button', { name: 'Retry' }));

    await within(calendars).findByRole('button', { name: /, Connected$/ });
  });

  it('opens the provider page inside Accounts from its tile', async () => {
    seed({ hasKey: true });
    renderAccounts({ workspace: WORKSPACE });

    fireEvent.click(await screen.findByRole('button', { name: 'Claude, Works' }));

    expect(useAppStore.getState().appStudio).toEqual({
      kind: 'connections',
      focus: { kind: 'provider', provider: 'anthropic' },
    });
    expect(screen.queryByRole('button', { name: 'Open Models' })).toBeNull();
  });

  it('opens an integration page inside Accounts from its tile', async () => {
    seed({ hasKey: true });
    renderAccounts({ workspace: WORKSPACE });

    fireEvent.click(await screen.findByRole('button', { name: /^Linear, / }));

    expect(useAppStore.getState().appStudio).toEqual({
      kind: 'connections',
      focus: { kind: 'tool', tool: 'linear' },
    });
  });
});
