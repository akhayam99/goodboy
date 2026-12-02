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
  GhTokenStatus,
  IntegrationBindingId,
  IntegrationCredentialId,
  IsoDateTime,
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
  readonly isCalendarRead?: boolean;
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

const seed = ({ hasKey, keyAnswer = () => hasKey, isCalendarRead = false }: KeyParams) => {
  stubStoryInvoke({
    ...(isCalendarRead && { db_select: [] }),
    integration_credential_has_secret: keyAnswer,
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

type RenderParams = {
  readonly workspace: Workspace | null;
};

const renderAccounts = ({ workspace }: RenderParams) =>
  render(<ConnectionsFocusView currentWorkspace={workspace} focus={null} />);

type TabParams = {
  readonly name: string;
};

const openTab = ({ name }: TabParams) => {
  fireEvent.click(screen.getByRole('tab', { name }));
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

describe('ConnectionsIndex', () => {
  it('shows a tile per set up connection and a Not set up row under each group', async () => {
    seed({ hasKey: true });
    renderAccounts({ workspace: WORKSPACE });

    await screen.findByRole('heading', { name: 'Accounts' });
    screen.getByText('1 of 2 providers ready · 2 of 7 integrations in Harborline');
    const providers = screen.getByRole('region', { name: 'Providers' });
    within(providers).getByText('This Mac, every workspace');
    within(providers).getByRole('button', { name: 'Claude, Signed in' });
    const providerSetup = within(providers).getByRole('group', { name: 'Not set up' });
    within(providerSetup).getByRole('button', { name: 'Gemini, Install CLI' });
    expect(screen.queryByRole('region', { name: 'Integrations' })).toBeNull();
    openTab({ name: 'Integrations' });
    const tools = screen.getByRole('region', { name: 'Integrations' });
    within(tools).getByText('Harborline workspace');
    within(tools).getByText('harborline-bot');
    await waitFor(() => expect(within(tools).getAllByText(/^Checked /)).toHaveLength(2));
    const github = within(tools).getByRole('button', { name: 'GitHub, Connected' });
    within(github.parentElement ?? github).getByText(/^Checked /);
    within(tools).getByRole('button', { name: 'Linear, Connected' });
    expect(
      within(within(tools).getByRole('group', { name: 'Not set up' })).getAllByRole('button'),
    ).toHaveLength(5);
  });

  it('turns the word and the door reason red when the key is missing, without moving the tile', async () => {
    seed({ hasKey: false });
    renderAccounts({ workspace: WORKSPACE });
    openTab({ name: 'Integrations' });

    const tools = await screen.findByRole('region', { name: 'Integrations' });
    await within(tools).findByRole('button', { name: 'Linear, Key missing' });
    expect(
      within(tools)
        .getAllByRole('button')
        .map((button) => button.getAttribute('data-connection-tile')),
    ).toEqual(['github', 'linear', null, null, null, null, null]);
    expect(connectionsAttentionOf({ state: useAppStore.getState(), nowMs: Date.now() })).toBe(
      'Linear: Key missing',
    );
  });

  it('says how to connect tools when no workspace is open', async () => {
    seed({ hasKey: true });
    renderAccounts({ workspace: null });
    openTab({ name: 'Integrations' });

    const tools = await screen.findByRole('region', { name: 'Integrations' });
    within(tools).getByText('Open a workspace to connect its tools');
    expect(within(tools).queryAllByRole('button')).toHaveLength(0);
    screen.getByText('1 of 2 providers ready');
  });

  it('asks for a first provider when nothing is set up', async () => {
    seed({ hasKey: true });
    useAppStore.setState({
      providers: [aProvider({ id: 'anthropic', label: 'Claude', connection: 'missing' })],
    });
    renderAccounts({ workspace: WORKSPACE });

    await screen.findByText('Connect a provider to start a session');
  });

  it('checks every tool again from the refresh button', async () => {
    seed({ hasKey: true });
    renderAccounts({ workspace: WORKSPACE });
    openTab({ name: 'Integrations' });
    const tools = await screen.findByRole('region', { name: 'Integrations' });
    await waitFor(() => expect(within(tools).getAllByText(/^Checked /)).toHaveLength(2));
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

  it('leaves a tool bound only to a project under Not set up, as its page does', async () => {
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
    openTab({ name: 'Integrations' });

    const tools = await screen.findByRole('region', { name: 'Integrations' });
    const setup = within(tools).getByRole('group', { name: 'Not set up' });
    expect(within(setup).getAllByRole('button')).toHaveLength(6);
    expect(within(tools).queryByRole('button', { name: /^Linear, Connected|Checking/ })).toBeNull();
    expect(connectionsAttentionOf({ state: useAppStore.getState(), nowMs: Date.now() })).toBeNull();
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

  it('opens the provider page inside Accounts from its tile and the role models in Settings', async () => {
    seed({ hasKey: true });
    const onOpen = vi.fn();
    window.addEventListener('goodboy:open-settings', onOpen);
    renderAccounts({ workspace: WORKSPACE });

    fireEvent.click(await screen.findByRole('button', { name: 'Claude, Signed in' }));

    expect(useAppStore.getState().appStudio).toEqual({
      kind: 'connections',
      focus: { kind: 'provider', provider: 'anthropic' },
    });

    screen.getByText('Which model each role uses is in Settings, Models.');
    fireEvent.click(screen.getByRole('button', { name: 'Open Models' }));

    expect(onOpen.mock.calls.map(([event]) => event.detail)).toEqual([
      { scope: 'workspace', section: 'models' },
    ]);
    window.removeEventListener('goodboy:open-settings', onOpen);
  });

  it('opens the setup of a provider that is not set up on its page inside Accounts', async () => {
    seed({ hasKey: true });
    const onOpen = vi.fn();
    window.addEventListener('goodboy:open-settings', onOpen);
    renderAccounts({ workspace: WORKSPACE });

    fireEvent.click(await screen.findByRole('button', { name: 'Gemini, Install CLI' }));

    expect(onOpen).not.toHaveBeenCalled();
    expect(useAppStore.getState().appStudio).toEqual({
      kind: 'connections',
      focus: { kind: 'provider', provider: 'gemini', action: 'install' },
    });
    window.removeEventListener('goodboy:open-settings', onOpen);
  });

  it('opens an integration page inside Accounts from its tile', async () => {
    seed({ hasKey: true });
    const onOpen = vi.fn();
    window.addEventListener('goodboy:open-settings', onOpen);
    renderAccounts({ workspace: WORKSPACE });
    openTab({ name: 'Integrations' });

    fireEvent.click(await screen.findByRole('button', { name: /^Linear, / }));

    expect(onOpen).not.toHaveBeenCalled();
    expect(useAppStore.getState().appStudio).toEqual({
      kind: 'connections',
      focus: { kind: 'tool', tool: 'linear' },
    });
    window.removeEventListener('goodboy:open-settings', onOpen);
  });

  it('opens the page of an integration that is not set up inside Accounts', async () => {
    seed({ hasKey: true });
    renderAccounts({ workspace: WORKSPACE });
    openTab({ name: 'Integrations' });

    const tools = await screen.findByRole('region', { name: 'Integrations' });
    const setup = within(tools).getByRole('group', { name: 'Not set up' });
    fireEvent.click(within(setup).getByRole('button', { name: /^Jira, / }));

    expect(useAppStore.getState().appStudio).toEqual({
      kind: 'connections',
      focus: { kind: 'tool', tool: 'jira' },
    });
  });

  it('splits Accounts in three tabs and says what the page is for', async () => {
    seed({ hasKey: true, isCalendarRead: true });
    renderAccounts({ workspace: WORKSPACE });

    await screen.findByRole('heading', { name: 'Accounts' });
    screen.getByText('Agents, calendar and tools you connected.');
    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Providers',
      'Calendar',
      'Integrations',
    ]);
    openTab({ name: 'Calendar' });

    await within(screen.getByRole('region', { name: 'Calendar' })).findByText(
      'See your meetings next to your agents. Your calendar is read, never changed.',
    );
    expect(screen.queryByRole('region', { name: 'Providers' })).toBeNull();
  });

  it('comes back from an integration page to the Integrations tab', async () => {
    seed({ hasKey: true });
    const { rerender } = render(
      <ConnectionsFocusView
        currentWorkspace={WORKSPACE}
        focus={{ kind: 'tool', tool: 'linear' }}
      />,
    );

    rerender(<ConnectionsFocusView currentWorkspace={WORKSPACE} focus={null} />);

    await screen.findByRole('region', { name: 'Integrations' });
    expect(screen.getByRole('tab', { name: 'Integrations' }).getAttribute('aria-selected')).toBe(
      'true',
    );
  });
});
