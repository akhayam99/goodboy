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
  it('shows a tile per set up provider, the rest as Add tiles by domain, and Not set up for tools', async () => {
    seed({ hasKey: true });
    renderAccounts({ workspace: WORKSPACE });

    await screen.findByRole('heading', { name: 'Accounts' });
    expect(screen.queryByText(/providers ready/)).toBeNull();
    const providers = screen.getByRole('region', { name: 'Providers' });
    expect(within(providers).queryByText('This Mac, every workspace')).toBeNull();
    within(providers).getByRole('button', { name: 'Claude, Signed in' });
    expect(within(providers).queryByRole('group', { name: 'Not set up' })).toBeNull();
    const add = screen.getByRole('region', { name: 'Add a provider' });
    within(within(add).getByRole('group', { name: 'Coding agents' })).getByRole('button', {
      name: 'Add Gemini',
    });
    expect(screen.queryByRole('region', { name: 'Integrations' })).toBeNull();
    openTab({ name: 'Integrations' });
    const tools = screen.getByRole('region', { name: 'Integrations' });
    within(tools).getByText('For Harborline');
    within(tools).getByText('harborline-bot');
    expect(within(tools).queryAllByText(/^Checked /)).toHaveLength(0);
    within(tools).getByRole('button', { name: 'GitHub, Connected' });
    within(tools).getByRole('button', { name: 'Linear, Connected' });
    expect(
      within(within(tools).getByRole('group', { name: 'Not set up' })).getAllByRole('button'),
    ).toHaveLength(5);
  });

  it('keeps every detail of a connected provider card and its click', async () => {
    seed({ hasKey: true });
    renderAccounts({ workspace: WORKSPACE });

    await screen.findByRole('button', { name: 'Claude, Signed in' });
    const tile = document.querySelector<HTMLElement>(
      '[data-connection-tile="anthropic"]',
    )?.parentElement;
    if (tile === null || tile === undefined) {
      throw new Error('no Claude tile');
    }
    within(tile).getByText('Claude');
    within(tile).getByText('Signed in');
    within(tile).getByText('mara.quint@harborline.dev');
    within(tile).getByText(/^\d+ of \d+ models in the picker$/);
    within(tile).getByText('No usage reported yet');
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
    within(tools).getByText('Open a workspace to connect tools.');
    expect(within(tools).queryAllByRole('button')).toHaveLength(0);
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
    await within(tools).findByRole('button', { name: 'Linear, Connected' });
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

  it('opens the provider page inside Accounts from its tile', async () => {
    seed({ hasKey: true });
    renderAccounts({ workspace: WORKSPACE });

    fireEvent.click(await screen.findByRole('button', { name: 'Claude, Signed in' }));

    expect(useAppStore.getState().appStudio).toEqual({
      kind: 'connections',
      focus: { kind: 'provider', provider: 'anthropic' },
    });
    expect(screen.queryByRole('button', { name: 'Open Models' })).toBeNull();
  });

  it('opens the setup of a provider that is not set up on its page inside Accounts', async () => {
    seed({ hasKey: true });
    renderAccounts({ workspace: WORKSPACE });

    fireEvent.click(await screen.findByRole('button', { name: 'Add Gemini' }));

    expect(useAppStore.getState().appStudio).toEqual({
      kind: 'connections',
      focus: { kind: 'provider', provider: 'gemini', action: 'install' },
    });
  });

  it('opens an integration page inside Accounts from its tile', async () => {
    seed({ hasKey: true });
    renderAccounts({ workspace: WORKSPACE });
    openTab({ name: 'Integrations' });

    fireEvent.click(await screen.findByRole('button', { name: /^Linear, / }));

    expect(useAppStore.getState().appStudio).toEqual({
      kind: 'connections',
      focus: { kind: 'tool', tool: 'linear' },
    });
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
    screen.getByRole('button', { name: 'Help' });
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
