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
import { SETTING_HIDDEN_MODELS } from '../../../../settings/settings';
import type { ProviderDisplayInfo } from '../../../providers';
import { WeightsBand } from './index';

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
  { id: 'codex', state: 'backup' },
];

const CONNECTED: ReadonlyArray<ProviderId> = ['anthropic', 'codex', 'openrouter'];

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const saveSetting = vi.fn(async (_key: string, _value: string) => undefined);

beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ patch_workspace_overrides: null });
  saveSetting.mockClear();
  useAppStore.setState({
    workspaces: [WORKSPACE],
    currentWorkspaceId: WORKSPACE.id,
    providers: CONNECTED.map((id) => providerInfo({ id })),
    providerProbeSeq: 1,
    saveSetting,
    workspaceOverrides: {
      [WORKSPACE.id]: { ...WORKSPACE.overrides, providerPool: POLICY },
    },
  });
});

afterEach(cleanup);

type ColumnParams = {
  readonly name: string;
};

const column = ({ name }: ColumnParams) =>
  within(screen.getByRole('region', { name: `${name} models` }));

describe('Models by weight', () => {
  it('shows the models of the connected Lead providers in the column of their weight', () => {
    render(<WeightsBand workspaceId={WORKSPACE.id} />);

    column({ name: 'Heavy' }).getByRole('switch', { name: 'Use Opus 5.5' });
    column({ name: 'Standard' }).getByRole('switch', { name: 'Use Sonnet 5.5' });
    column({ name: 'Light' }).getByRole('switch', { name: 'Use Haiku 5.5' });
    expect(column({ name: 'Heavy' }).queryByRole('switch', { name: 'Use Sonnet 5.5' })).toBeNull();
  });

  it('never shows the models of a provider that is not connected or never runs the Lead', () => {
    render(<WeightsBand workspaceId={WORKSPACE.id} />);

    expect(screen.queryByRole('region', { name: 'Copilot' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Cursor' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'OpenRouter' })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Gemini' })).toBeNull();
  });

  it('turns the newest version of a line on and an older version off', () => {
    render(<WeightsBand workspaceId={WORKSPACE.id} />);

    expect(
      column({ name: 'Heavy' })
        .getByRole('switch', { name: 'Use Opus 5.5' })
        .getAttribute('aria-checked'),
    ).toBe('true');
    fireEvent.click(column({ name: 'Heavy' }).getByRole('button', { name: /Older versions/ }));
    expect(
      column({ name: 'Heavy' })
        .getByRole('switch', { name: 'Use Opus 4.8' })
        .getAttribute('aria-checked'),
    ).toBe('false');
  });

  it('writes the hidden models when a model is switched off', async () => {
    render(<WeightsBand workspaceId={WORKSPACE.id} />);

    fireEvent.click(column({ name: 'Heavy' }).getByRole('switch', { name: 'Use Opus 5.5' }));

    await waitFor(() =>
      expect(saveSetting).toHaveBeenCalledWith(
        SETTING_HIDDEN_MODELS,
        expect.stringContaining('opus-5.5'),
      ),
    );
  });

  it('moves a model to another weight and stores it for this workspace', async () => {
    render(<WeightsBand workspaceId={WORKSPACE.id} />);

    fireEvent.click(column({ name: 'Heavy' }).getByRole('button', { name: 'Move Opus 5.5' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Move to Light' }));

    await waitFor(() =>
      expect(useAppStore.getState().workspaceOverrides[WORKSPACE.id]?.modelWeights).toEqual({
        'anthropic:opus-5.5': 'light',
      }),
    );
    column({ name: 'Light' }).getByRole('switch', { name: 'Use Opus 5.5' });
    expect(column({ name: 'Heavy' }).queryByRole('switch', { name: 'Use Opus 5.5' })).toBeNull();
  });

  it('moves a model one weight lighter with Alt and the right arrow', async () => {
    render(<WeightsBand workspaceId={WORKSPACE.id} />);

    fireEvent.keyDown(
      column({ name: 'Heavy' }).getByRole('listitem', { name: /^Opus 5.5, Heavy/ }),
      {
        key: 'ArrowRight',
        altKey: true,
      },
    );

    await waitFor(() =>
      expect(useAppStore.getState().workspaceOverrides[WORKSPACE.id]?.modelWeights).toEqual({
        'anthropic:opus-5.5': 'standard',
      }),
    );
  });

  it('puts a moved model back to its shipped weight and clears the store when none is left', async () => {
    useAppStore.setState({
      workspaceOverrides: {
        [WORKSPACE.id]: {
          ...WORKSPACE.overrides,
          providerPool: POLICY,
          modelWeights: { 'anthropic:opus-5.5': 'light' },
        },
      },
    });
    render(<WeightsBand workspaceId={WORKSPACE.id} />);

    fireEvent.click(column({ name: 'Light' }).getByRole('button', { name: 'Move Opus 5.5' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Back to shipped weight' }));

    await waitFor(() =>
      expect(
        useAppStore.getState().workspaceOverrides[WORKSPACE.id]?.modelWeights ?? null,
      ).toBeNull(),
    );
    column({ name: 'Heavy' }).getByRole('switch', { name: 'Use Opus 5.5' });
  });

  it('offers Reset to shipped weights only after a model was moved', async () => {
    render(<WeightsBand workspaceId={WORKSPACE.id} />);
    expect(screen.queryByRole('button', { name: 'Reset to shipped weights' })).toBeNull();

    cleanup();
    useAppStore.setState({
      workspaceOverrides: {
        [WORKSPACE.id]: {
          ...WORKSPACE.overrides,
          providerPool: POLICY,
          modelWeights: { 'anthropic:opus-5.5': 'light' },
        },
      },
    });
    render(<WeightsBand workspaceId={WORKSPACE.id} />);
    fireEvent.click(screen.getByRole('button', { name: 'Reset to shipped weights' }));

    await waitFor(() =>
      expect(
        useAppStore.getState().workspaceOverrides[WORKSPACE.id]?.modelWeights ?? null,
      ).toBeNull(),
    );
  });

  it('shows only the chosen providers when a provider filter is set, and all again on All', () => {
    render(<WeightsBand workspaceId={WORKSPACE.id} />);
    const filter = within(screen.getByRole('group', { name: 'Show providers' }));

    fireEvent.click(filter.getByRole('button', { name: 'Codex' }));
    expect(screen.queryByRole('region', { name: 'Claude' })).toBeNull();
    expect(screen.getAllByRole('region', { name: 'Codex' }).length).toBeGreaterThan(0);

    fireEvent.click(filter.getByRole('button', { name: 'All' }));
    expect(screen.getAllByRole('region', { name: 'Claude' }).length).toBeGreaterThan(0);
  });

  it('offers only connected providers in the filter', () => {
    render(<WeightsBand workspaceId={WORKSPACE.id} />);
    const filter = within(screen.getByRole('group', { name: 'Show providers' }));

    expect(filter.getAllByRole('button').map((button) => button.textContent)).toEqual([
      'All',
      'Claude',
      'Codex',
    ]);
  });

  it('says how many models have room per weight from the provider order', () => {
    render(<WeightsBand workspaceId={WORKSPACE.id} />);

    column({ name: 'Heavy' }).getByText(/on have room, \d+ backup/);
  });

  it('writes no effort range such as low to max anywhere', () => {
    render(<WeightsBand workspaceId={WORKSPACE.id} />);

    expect(screen.queryByText(/low to/i)).toBeNull();
  });

  it('reports the error and keeps the old weight when the write fails', async () => {
    stubStoryInvoke({
      patch_workspace_overrides: () => {
        throw new Error('settings file is locked');
      },
    });
    render(<WeightsBand workspaceId={WORKSPACE.id} />);

    fireEvent.click(column({ name: 'Heavy' }).getByRole('button', { name: 'Move Opus 5.5' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Move to Light' }));

    await waitFor(() => screen.getByText(/settings file is locked/));
    expect(
      useAppStore.getState().workspaceOverrides[WORKSPACE.id]?.modelWeights ?? null,
    ).toBeNull();
    column({ name: 'Heavy' }).getByRole('switch', { name: 'Use Opus 5.5' });
  });
});
