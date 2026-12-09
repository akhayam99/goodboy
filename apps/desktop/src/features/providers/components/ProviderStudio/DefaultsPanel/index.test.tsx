// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../store/storyHarness')).dbModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).dbLibModuleMock(),
);

vi.mock('../../../../../shared/components/RoutingPicker', () => ({
  RoutingPicker: ({
    ariaLabel,
    provider,
    model,
    overridden,
    onChange,
    onReset,
  }: {
    ariaLabel: string;
    provider: string;
    model: string;
    overridden?: boolean;
    onChange: (route: { provider: string; model: string; effort: string }) => void;
    onReset?: () => void;
  }) => (
    <>
      <span
        data-testid={`${ariaLabel} shown`}
      >{`${provider}:${model}:${overridden === true}`}</span>
      <button
        type="button"
        aria-label={`${ariaLabel} pick`}
        onClick={() => onChange({ provider: 'codex', model: 'gpt-6.2-sol', effort: 'high' })}
      >
        pick
      </button>
      <button type="button" aria-label={`${ariaLabel} reset`} onClick={onReset}>
        reset
      </button>
    </>
  ),
}));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ProviderId, ProviderPolicy, WorkspaceId } from '@goodboy/types';
import { aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../../store/storyHarness';
import type { ProviderDisplayInfo } from '../../../providers';
import { DefaultsPanel } from './index';

const WORKSPACE = aWorkspace({ id: 'workspace-harborline' as WorkspaceId, name: 'Harborline' });

const providerInfo = ({ id }: { readonly id: ProviderId }): ProviderDisplayInfo => ({
  id,
  binary: id,
  capabilities: { models: [] },
  connection: 'connected',
  version: null,
  identity: null,
  label: id,
  error: null,
  docsUrl: '',
});

const POLICY: ProviderPolicy = [
  { id: 'anthropic', state: 'on' },
  { id: 'codex', state: 'on' },
];

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ patch_workspace_overrides: null });
  useAppStore.setState({
    workspaces: [WORKSPACE],
    currentWorkspaceId: WORKSPACE.id,
    providers: (['anthropic', 'codex'] as const).map((id) => providerInfo({ id })),
    providerProbeSeq: 1,
    loadSetting: vi.fn(async (): Promise<string | null> => null),
    workspaceOverrides: {
      [WORKSPACE.id]: { ...WORKSPACE.overrides, providerPool: POLICY },
    },
  });
});

afterEach(cleanup);

const renderPage = () =>
  render(<DefaultsPanel workspaceId={WORKSPACE.id} scopeLabel={WORKSPACE.name} />);

describe('the Models page', () => {
  it('has three groups in this order: Providers, Models by weight, Lead and chats', () => {
    renderPage();

    expect(
      screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(['Providers', 'Models by weight', 'Lead and chats']);
  });

  it('has no role rows, background task rows or Reset all to Auto', () => {
    renderPage();

    expect(screen.queryByText('Background tasks')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Reset all to Auto' })).toBeNull();
    expect(screen.queryByText('Chat')).toBeNull();
  });
});

describe('Lead and chats', () => {
  const group = () => within(screen.getByRole('region', { name: 'Lead and chats' }));

  it('has one row for the Lead and one for new chats, and no effort row', () => {
    renderPage();

    group().getByText('New chats');
    group().getByText('Answers, then hands the work to agents by weight.');
    expect(screen.queryByText('Effort')).toBeNull();
  });

  it('saves the Lead model as the Lead role model and reads it back as chosen', async () => {
    renderPage();

    fireEvent.click(group().getByRole('button', { name: 'Lead routing pick' }));

    await waitFor(() =>
      expect(
        useAppStore.getState().workspaceOverrides[WORKSPACE.id]?.roleModels?.auto,
      ).toMatchObject({ providerId: 'codex', model: 'gpt-6.2-sol' }),
    );
    expect(group().getByTestId('Lead routing shown').textContent).toBe('codex:gpt-6.2-sol:true');
  });

  it('puts the Lead back to Auto when the choice is reset', async () => {
    renderPage();
    fireEvent.click(group().getByRole('button', { name: 'Lead routing pick' }));
    await waitFor(() =>
      expect(group().getByTestId('Lead routing shown').textContent).toContain(':true'),
    );

    fireEvent.click(group().getByRole('button', { name: 'Lead routing reset' }));

    await waitFor(() =>
      expect(
        useAppStore.getState().workspaceOverrides[WORKSPACE.id]?.roleModels?.auto ?? null,
      ).toBeNull(),
    );
  });
});
