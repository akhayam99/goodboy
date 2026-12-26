// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ProviderDisplayInfo } from '../../../providers';

const { state } = vi.hoisted(() => {
  const providerConnectionTests: Record<string, unknown> = {};
  const providerHealth: Record<string, unknown> = {};
  const providerAvailability: Record<string, unknown> = {};
  return {
    state: {
      providerConnect: { anthropic: { phase: 'idle' }, codex: { phase: 'idle' } } as Record<
        string,
        { phase: string }
      >,
      connectProvider: vi.fn(async () => undefined),
      logoutProvider: vi.fn(async () => undefined),
      refreshProviders: vi.fn(async () => undefined),
      checkProviderAvailability: vi.fn(async () => undefined),
      providerAvailability,
      providers: [] as ReadonlyArray<unknown>,
      providerCredentials: [] as ReadonlyArray<{ providerId: string }>,
      authResults: { anthropic: { state: 'connected', identity: 'dev@acme.test', plan: 'team' } },
      providerLimits: {} as Record<string, unknown>,
      workspaces: [] as ReadonlyArray<never>,
      currentWorkspaceId: null as string | null,
      cliRequirements: [] as ReadonlyArray<unknown>,
      providerLifecycle: {
        anthropic: { phase: 'idle', action: null, runId: null, errorTail: null },
        codex: { phase: 'idle', action: null, runId: null, errorTail: null },
      },
      agentTurnState: {},
      budgetRules: [],
      loadBudgetRules: vi.fn(async () => undefined),
      runRouting: {},
      updateProviderCli: vi.fn(async () => undefined),
      providerConnectionTests,
      testProviderConnection: vi.fn(async () => undefined),
      providerHealth,
    },
  };
});

vi.mock('../../../../../store', () => ({
  useAppStore: Object.assign(<T,>(selector: (store: typeof state) => T) => selector(state), {
    getState: () => state,
    subscribe: () => () => undefined,
  }),
}));

vi.mock('../../../../../shared/components/Toast', () => ({
  useToast: () => ({ showToast: vi.fn() }),
}));

vi.mock('../ProviderCredentialsSection', () => ({
  ProviderCredentialsSection: ({ providerId }: { readonly providerId: string }) => (
    <section aria-label={`API keys for ${providerId}`} />
  ),
}));
vi.mock('../ProviderBindingsSection', () => ({ ProviderBindingsSection: () => null }));
vi.mock('./UsageGroup', () => ({
  UsageGroup: ({ providerId }: { readonly providerId: string }) => (
    <section aria-label={`Usage for ${providerId}`} />
  ),
}));
vi.mock('./ModelsGroup', () => ({
  ModelsGroup: () => <section aria-label="Models" />,
}));
vi.mock('./McpGroup', () => ({ McpGroup: () => null }));

import { ProviderDetailBody } from '../../../ProviderDetailBody';

afterEach(() => {
  cleanup();
  state.logoutProvider.mockClear();
  state.connectProvider.mockClear();
});

const info = {
  id: 'anthropic',
  label: 'Claude',
  binary: 'claude',
  version: '2.1.0',
  connection: 'connected',
  identity: 'dev@acme.test',
  error: null,
  docsUrl: 'https://docs.claude.com',
} as unknown as ProviderDisplayInfo;

const regionNames = (): ReadonlyArray<string> =>
  screen.getAllByRole('region').map((region) => region.getAttribute('aria-label') ?? '');

describe('ProviderPage', () => {
  it('opens on the attention notice when the provider is about to run out, above the usage', () => {
    state.providerLimits = {
      anthropic: {
        providerId: 'anthropic',
        plan: null,
        status: 'warning',
        windows: [
          {
            kind: 'fiveHour',
            model: null,
            status: 'warning',
            usedFraction: 0.9,
            resetsAt: new Date(Date.now() + 3_600_000).toISOString(),
          },
        ],
        observedAt: new Date().toISOString(),
      },
    };
    try {
      render(
        <ProviderDetailBody
          info={info}
          shouldAutoConnect={false}
          isModelsFocused={false}
          workspaceId={null}
          shouldAutoUpdate={false}
        />,
      );

      const notice = screen.getByText('Claude is about to run out.');
      const usage = screen.getByRole('region', { name: 'Usage for anthropic' });
      expect(notice.compareDocumentPosition(usage) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    } finally {
      state.providerLimits = {};
    }
  });

  it('shows no attention notice for a provider with room left', () => {
    render(
      <ProviderDetailBody
        info={info}
        shouldAutoConnect={false}
        isModelsFocused={false}
        workspaceId={null}
        shouldAutoUpdate={false}
      />,
    );

    expect(screen.queryByText(/about to run out|is out/)).toBeNull();
  });

  it('lays out usage, models, account and what works in that order', () => {
    render(
      <ProviderDetailBody
        info={info}
        shouldAutoConnect={false}
        isModelsFocused={false}
        workspaceId={null}
        shouldAutoUpdate={false}
      />,
    );

    expect(regionNames()).toEqual(['Usage for anthropic', 'Models', 'Account', 'Permissions']);
  });

  it('says the plan once and the account in the account group', () => {
    render(
      <ProviderDetailBody
        info={info}
        shouldAutoConnect={false}
        isModelsFocused={false}
        workspaceId={null}
        shouldAutoUpdate={false}
      />,
    );

    expect(screen.getAllByText('Team plan')).toHaveLength(1);
    expect(screen.getByText('dev@acme.test')).toBeDefined();
    expect(screen.queryByText(/Confirmed/)).toBeNull();
  });

  it('says what each mode does on this cli', () => {
    const codex = { ...info, id: 'codex', label: 'Codex', binary: 'codex' } as ProviderDisplayInfo;
    render(
      <ProviderDetailBody
        info={codex}
        shouldAutoConnect={false}
        isModelsFocused={false}
        workspaceId={null}
        shouldAutoUpdate={false}
      />,
    );

    const permissions = within(screen.getByRole('region', { name: 'Permissions' }));
    fireEvent.click(permissions.getByRole('button', { name: 'Permissions' }));
    const rows = permissions.getAllByRole('listitem').map((row) => row.textContent);
    expect(rows).toContain('Ask firstNot availableRuns as Read only');
    expect(rows).toContain("RulesNot followedAllow and Deny rules aren't followed.");
  });

  it('names the verbs of the header menu from the provider kind, Disconnect last', () => {
    render(
      <ProviderDetailBody
        info={info}
        shouldAutoConnect={false}
        isModelsFocused={false}
        workspaceId={null}
        shouldAutoUpdate={false}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'More Claude actions' }));

    expect(screen.getAllByRole('menuitem').map((item) => item.textContent)).toEqual([
      'Check again',
      'Sign in again',
      'History',
      'Copy CLI path',
      'Disconnect',
    ]);
  });

  it('holds no button in the account row', () => {
    render(
      <ProviderDetailBody
        info={info}
        shouldAutoConnect={false}
        isModelsFocused={false}
        workspaceId={null}
        shouldAutoUpdate={false}
      />,
    );

    const account = within(screen.getByRole('region', { name: 'Account' }));
    expect(account.queryByRole('button', { name: 'Disconnect' })).toBeNull();
    expect(account.queryByRole('button', { name: 'Sign in again' })).toBeNull();
    expect(account.queryByRole('button', { name: 'Test connection' })).toBeNull();
    expect(account.queryByRole('button', { name: 'History' })).toBeNull();
  });

  it('signs the provider out only after the confirm in the header menu', () => {
    render(
      <ProviderDetailBody
        info={info}
        shouldAutoConnect={false}
        isModelsFocused={false}
        workspaceId={null}
        shouldAutoUpdate={false}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'More Claude actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Disconnect' }));
    expect(state.logoutProvider).not.toHaveBeenCalled();

    const confirm = screen.getByRole('group', { name: 'Disconnect Claude?' });
    fireEvent.click(within(confirm).getByRole('button', { name: 'Disconnect' }));
    expect(state.logoutProvider).toHaveBeenCalledWith('anthropic');
  });

  it('opens and hides the history from the header menu', () => {
    state.providerHealth = {
      anthropic: { standing: 'connected', events: [], evidence: { serverAccepted: true } },
    };
    try {
      render(
        <ProviderDetailBody
          info={info}
          shouldAutoConnect={false}
          isModelsFocused={false}
          workspaceId={null}
          shouldAutoUpdate={false}
        />,
      );
      expect(screen.queryByRole('region', { name: 'Claude connection history' })).toBeNull();

      fireEvent.click(screen.getByRole('button', { name: 'More Claude actions' }));
      fireEvent.click(screen.getByRole('menuitem', { name: 'History' }));
      expect(screen.getByRole('region', { name: 'Claude connection history' })).toBeDefined();

      fireEvent.click(screen.getByRole('button', { name: 'Hide history' }));
      expect(screen.queryByRole('region', { name: 'Claude connection history' })).toBeNull();
    } finally {
      state.providerHealth = {};
    }
  });

  it('checks again by recomputing availability and testing the connection', async () => {
    render(
      <ProviderDetailBody
        info={info}
        shouldAutoConnect={false}
        isModelsFocused={false}
        workspaceId={null}
        shouldAutoUpdate={false}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'More Claude actions' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem', { name: 'Check again' }));
    });

    expect(state.checkProviderAvailability).toHaveBeenCalledWith({ isFresh: true });
    expect(state.testProviderConnection).toHaveBeenCalledWith({ providerId: 'anthropic' });
  });

  it('shows only the connect card while the provider is not connected', () => {
    render(
      <ProviderDetailBody
        info={{ ...info, connection: 'missing' } as ProviderDisplayInfo}
        shouldAutoConnect={false}
        isModelsFocused={false}
        workspaceId={null}
        shouldAutoUpdate={false}
      />,
    );

    expect(screen.queryByRole('region', { name: 'Usage for anthropic' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Account' })).toBeNull();
  });

  it('cancels the disconnect and keeps the provider signed in', () => {
    render(
      <ProviderDetailBody
        info={info}
        shouldAutoConnect={false}
        isModelsFocused={false}
        workspaceId={null}
        shouldAutoUpdate={false}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'More Claude actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Disconnect' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(state.logoutProvider).not.toHaveBeenCalled();
  });

  it('signs claude in again straight away', async () => {
    render(
      <ProviderDetailBody
        info={info}
        shouldAutoConnect={false}
        isModelsFocused={false}
        workspaceId={null}
        shouldAutoUpdate={false}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'More Claude actions' }));
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem', { name: 'Sign in again' }));
    });

    expect(state.connectProvider).toHaveBeenCalledWith({
      providerId: 'anthropic',
      step: 'login',
    });
  });

  it('asks before signing codex in again, since codex signs out first', () => {
    const codex = { ...info, id: 'codex', label: 'Codex', binary: 'codex' } as ProviderDisplayInfo;
    render(
      <ProviderDetailBody
        info={codex}
        shouldAutoConnect={false}
        isModelsFocused={false}
        workspaceId={null}
        shouldAutoUpdate={false}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'More Codex actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Sign in again' }));
    expect(state.connectProvider).not.toHaveBeenCalled();
    const confirm = screen.getByRole('group', { name: 'Sign in to Codex again?' });
    expect(screen.getByText('Signing in again signs you out of Codex first.')).toBeDefined();

    fireEvent.click(within(confirm).getByRole('button', { name: 'Sign in again' }));
    expect(state.connectProvider).toHaveBeenCalledTimes(1);
    expect(state.connectProvider).toHaveBeenCalledWith({ providerId: 'codex', step: 'login' });
  });

  it('opens the api key form in the account only when asked', () => {
    render(
      <ProviderDetailBody
        info={info}
        shouldAutoConnect={false}
        isModelsFocused={false}
        workspaceId={null}
        shouldAutoUpdate={false}
      />,
    );
    expect(screen.queryByRole('form', { name: 'Use an API key' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /Use an API key instead/ }));

    const account = within(screen.getByRole('region', { name: 'Account' }));
    account.getByRole('form', { name: 'Use an API key' });
    expect(screen.queryByRole('region', { name: 'API keys for anthropic' })).toBeNull();
  });
});
