// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../store/storyHarness')).dbModuleMock());
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  DEFAULT_WORKFLOW_RULES,
  type ProviderConnectionState,
  type ProviderId,
  type ProviderPolicy,
  type WorkspaceId,
} from '@goodboy/types';
import { aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../store/storyHarness';
import { WorkflowRulesPanel } from '../workflows/components/WorkflowRulesPanel';
import { ProvidersBand } from './components/ProviderStudio/ProvidersBand';
import type { ProviderDisplayInfo } from './providers';

const WORKSPACE = aWorkspace({ id: 'workspace-harborline' as WorkspaceId, name: 'Harborline' });

const LIST_LABEL = 'Providers, in order, for this workspace';

const providerInfo = ({ id }: { readonly id: ProviderId }): ProviderDisplayInfo => ({
  id,
  binary: id,
  capabilities: { models: [] },
  connection: 'connected' satisfies ProviderConnectionState,
  version: null,
  identity: null,
  label: id,
  error: null,
  docsUrl: '',
});

const POLICY: ProviderPolicy = [
  { id: 'anthropic', state: 'on' },
  { id: 'codex', state: 'on' },
  { id: 'cursor', state: 'backup' },
];

const CONNECTED: ReadonlyArray<ProviderId> = ['anthropic', 'codex', 'cursor', 'openrouter'];

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const seed = () => {
  useAppStore.setState({
    workspaces: [WORKSPACE],
    currentWorkspaceId: WORKSPACE.id,
    providers: CONNECTED.map((id) => providerInfo({ id })),
    providerProbeSeq: 1,
    workspaceOverrides: {
      [WORKSPACE.id]: { ...WORKSPACE.overrides, providerPool: POLICY },
    },
  });
};

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ patch_workspace_overrides: null });
  useAppStore.setState({ loadSetting: vi.fn(async (): Promise<string | null> => null) });
  seed();
});

afterEach(cleanup);

describe('the Providers group', () => {
  it('lists the providers the Lead runs on in the order it reads them', () => {
    render(<ProvidersBand workspaceId={WORKSPACE.id} />);

    const rows = within(screen.getByRole('list', { name: LIST_LABEL })).getAllByRole('listitem');
    expect(rows.map((row) => row.getAttribute('aria-label')?.split(',')[0])).toEqual([
      'Claude',
      'Codex',
      'Cursor',
    ]);
  });

  it('marks the providers that only read, never the ones that write', () => {
    render(<ProvidersBand workspaceId={WORKSPACE.id} />);

    const rows = within(screen.getByRole('list', { name: LIST_LABEL })).getAllByRole('listitem');
    expect(rows.map((row) => within(row).queryByText('reads only') !== null)).toEqual([
      false,
      false,
      true,
    ]);
  });

  it('keeps a chat provider out of the Lead order and says it is chat only', () => {
    render(<ProvidersBand workspaceId={WORKSPACE.id} />);

    const list = within(screen.getByRole('list', { name: LIST_LABEL }));
    expect(list.queryByText('OpenRouter')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Chat only/ }));
    within(screen.getByRole('list', { name: 'Chat only' })).getByText('OpenRouter');
  });

  it('names the providers that are not connected and links to Connections', () => {
    render(<ProvidersBand workspaceId={WORKSPACE.id} />);

    fireEvent.click(screen.getByRole('button', { name: /Not connected/ }));
    const list = within(screen.getByRole('list', { name: 'Not connected' }));
    list.getByText('Gemini');
    list.getByText('Copilot');
    expect(list.queryByText('Claude')).toBeNull();
    screen.getByRole('button', { name: 'Open Connections' });
  });

  it('writes the new state to the provider pool when a provider is turned off', async () => {
    render(<ProvidersBand workspaceId={WORKSPACE.id} />);

    fireEvent.click(
      within(screen.getByRole('tablist', { name: 'Codex policy' })).getByRole('tab', {
        name: 'Off',
      }),
    );

    await waitFor(() =>
      expect(useAppStore.getState().workspaceOverrides[WORKSPACE.id]?.providerPool).toContainEqual({
        id: 'codex',
        state: 'off',
      }),
    );
  });

  it('has no provider priority rule, room list or last hours any more', () => {
    render(<ProvidersBand workspaceId={WORKSPACE.id} />);

    expect(screen.queryByRole('tablist', { name: 'Provider priority' })).toBeNull();
    expect(screen.queryByRole('list', { name: 'Room right now' })).toBeNull();
    expect(screen.queryByTestId('last-hours')).toBeNull();
  });

  it('leaves the policy to Models: Runs has no rule, summary or link for it', () => {
    useAppStore.setState({
      workspaceOverrides: {
        [WORKSPACE.id]: {
          ...WORKSPACE.overrides,
          providerPool: POLICY,
          workflowRules: { ...DEFAULT_WORKFLOW_RULES, spreadByHeadroom: true },
        },
      },
    });
    render(<WorkflowRulesPanel workspaceId={WORKSPACE.id} />);

    expect(screen.queryByRole('tablist', { name: 'Provider priority' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Open Models' })).toBeNull();
  });
});
