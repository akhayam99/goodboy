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
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ProviderId, ProviderPolicy } from '@goodboy/types';
import { aWorkspace, nextWorkspaceId } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { SETTING_HIDDEN_MODELS } from '../../../../settings/settings';
import type { ProviderDisplayInfo } from '../../../providers';
import { LeadBand } from './index';

const WORKSPACE = aWorkspace({ id: nextWorkspaceId(), name: 'Harborline' });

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

const CONNECTED: ReadonlyArray<ProviderId> = ['anthropic', 'codex'];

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
    providers: CONNECTED.map((id) => providerInfo({ id })),
    providerProbeSeq: 1,
    settings: { [SETTING_HIDDEN_MODELS]: JSON.stringify({ anthropic: ['opus-5.6'] }) },
    workspaceOverrides: {
      [WORKSPACE.id]: { ...WORKSPACE.overrides, providerPool: POLICY },
    },
  });
});

afterEach(cleanup);

type SeedParams = {
  readonly model: string;
};

const leadOn = ({ model }: SeedParams): void =>
  useAppStore.setState({
    workspaceOverrides: {
      [WORKSPACE.id]: {
        ...WORKSPACE.overrides,
        providerPool: POLICY,
        roleModels: { auto: { providerId: 'anthropic', model, effort: 'medium' } },
      },
    },
  });

const renderBand = () =>
  render(<LeadBand workspaceId={WORKSPACE.id} connectedProviderIds={CONNECTED} voiceRow={null} />);

describe('who works with what', () => {
  it('says that a model you turned off still leads, and offers the way back', async () => {
    leadOn({ model: 'opus-5.6' });
    renderBand();

    screen.getByText('Off, still used here.');
    fireEvent.click(screen.getByRole('button', { name: 'Back to Auto' }));

    await waitFor(() =>
      expect(
        useAppStore.getState().workspaceOverrides[WORKSPACE.id]?.roleModels?.auto ?? null,
      ).toBeNull(),
    );
    expect(screen.queryByText('Off, still used here.')).toBeNull();
  });

  it('says nothing of the kind while the picked model is on', () => {
    leadOn({ model: 'sonnet-5.6' });
    renderBand();

    expect(screen.queryByText('Off, still used here.')).toBeNull();
  });
});
