// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { getCapabilities } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProviderDisplayInfo } from '../../../providers/providers';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  northwindFixture,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { VoiceModelPicker } from './VoiceModelPicker';

let store: StoryStore;
const patch = vi.fn(async (_params: unknown) => undefined);

const connected = (id: ProviderId): ProviderDisplayInfo => ({
  id,
  binary: id,
  capabilities: getCapabilities({ id }),
  connection: 'connected',
  version: null,
  identity: null,
  label: id,
  error: null,
  docsUrl: '',
});

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  patch.mockClear();
  store.setState(northwindFixture().state);
  store.setState({
    currentSessionId: null,
    providers: [connected('anthropic')],
    patchWorkspaceOverrides: patch,
  });
});

afterEach(() => {
  cleanup();
});

describe('the model picker of the Goodboy box', () => {
  it('shows Auto with the glyph and the resolved name, never raw words', () => {
    render(<VoiceModelPicker />);

    const trigger = screen.getByRole('button', { name: /^Model for Goodboy:/ });
    expect(trigger.textContent).toMatch(/^Auto/);
    expect(trigger.textContent).toMatch(/Sonnet \d/);
    expect(trigger.textContent).not.toContain('claude-');
    expect(trigger.querySelector('svg')).not.toBeNull();
  });

  it('writes the Voice commands preference of the workspace on a pick', () => {
    render(<VoiceModelPicker />);

    fireEvent.click(screen.getByRole('button', { name: /^Model for Goodboy:/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Haiku' }));

    const workspaceId = store.getState().currentWorkspaceId;
    expect(patch).toHaveBeenCalledTimes(1);
    expect(patch.mock.calls[0]?.[0]).toMatchObject({
      workspaceId,
      patch: { taskModels: { voice_coordinator: { providerId: 'anthropic' } } },
    });
  });
});
