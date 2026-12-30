// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { ACP_PRESETS, CUSTOM_PRESETS, setCustomProviders } from '@goodboy/core/providers';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../../../test/fakeResizeObserver';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { MOCK_SCENES } from '../../../registry';
import { ADDED_PROVIDER_SCENES } from './added-provider';

const WAIT = { timeout: 15_000 };

beforeAll(async () => {
  installFakeResizeObserver();
  Element.prototype.scrollIntoView = vi.fn();
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  clearSceneInvoke();
  storySpies.tauriInvoke.mockImplementation((command, args) => {
    if (typeof command !== 'string') {
      throw new Error('The scene command must be a string.');
    }
    return sceneInvoke({ command, args });
  });
});

afterEach(() => {
  cleanup();
  setCustomProviders({ providers: [] });
  localStorage.clear();
});

type MountParams = {
  readonly id: keyof typeof ADDED_PROVIDER_SCENES;
};

const mount = ({ id }: MountParams) => {
  const Scene = ADDED_PROVIDER_SCENES[id];
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
};

describe('added provider scenes', () => {
  it('registers every scene', () => {
    for (const id of Object.keys(ADDED_PROVIDER_SCENES)) {
      expect(MOCK_SCENES[id]).toBeDefined();
    }
  });

  it('opens the picker with one row for each model that is on', async () => {
    mount({ id: 'added-provider-picker' });

    const list = await screen.findByRole('group', { name: 'Model' }, WAIT);
    expect(within(list).getAllByRole('button')).toHaveLength(7);
  });

  it('lists each model in the weights of the workspace', async () => {
    mount({ id: 'added-provider-models' });

    await screen.findByText('harbor-large', undefined, WAIT);
    await screen.findByText('northwind-small', undefined, WAIT);
  });

  it('opens the connections page where a provider is added', async () => {
    mount({ id: 'added-provider-form' });

    await screen.findByRole('button', { name: 'Add an agent' }, WAIT);
  });

  it('shows one row for every preset when all of them are added', async () => {
    window.history.replaceState(null, '', '/?added=all');
    mount({ id: 'added-provider-form' });

    await screen.findByRole('button', { name: 'Remove Goose' }, WAIT);
    expect(screen.getAllByRole('button', { name: /^Remove / })).toHaveLength(
      ACP_PRESETS.length + CUSTOM_PRESETS.length,
    );
    window.history.replaceState(null, '', '/');
  });
});
