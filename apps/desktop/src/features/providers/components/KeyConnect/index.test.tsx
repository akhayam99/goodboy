// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { KeyConnect } from './index';

const STAND_IN = 'sk-or-stand-in-000000';

let store: StoryStore;
const createCredential = vi.fn();
const connectProvider = vi.fn(async () => undefined);
const onDone = vi.fn();

type SeedParams = {
  readonly version: string | null;
};

const seed = ({ version }: SeedParams): void => {
  const { providers } = store.getState();
  store.setState({
    createCredential,
    connectProvider,
    refreshProviders: async () => undefined,
    providers: providers.map((provider) =>
      provider.id === 'openrouter'
        ? {
            ...provider,
            version,
            connection: version === null ? 'missing' : 'installed_disconnected',
          }
        : provider,
    ),
  });
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  createCredential.mockReset().mockResolvedValue(undefined);
  connectProvider.mockClear();
  onDone.mockReset();
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const mount = () => render(<KeyConnect providerId="openrouter" onDone={onDone} />);

const typeKey = async () => {
  fireEvent.change(screen.getByLabelText(/key/i, { selector: 'input' }), {
    target: { value: STAND_IN },
  });
  await act(async () => vi.advanceTimersByTimeAsync(5_000));
};

const sendKey = async () => {
  await typeKey();
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Check with OpenRouter' }));
  });
};

describe('an agent that runs on a key', () => {
  it('sends nothing while the key is typed, then sends it on Enter', async () => {
    seed({ version: '1.19.6' });
    mount();

    await typeKey();
    expect(createCredential).not.toHaveBeenCalled();

    await act(async () => {
      fireEvent.keyDown(screen.getByLabelText(/key/i, { selector: 'input' }), { key: 'Enter' });
    });
    expect(createCredential).toHaveBeenCalledExactlyOnceWith('openrouter', '', STAND_IN);
  });

  it('checks the key on a press, saves it and goes on, without ever drawing it', async () => {
    seed({ version: '1.19.6' });
    mount();

    await sendKey();

    expect(createCredential).toHaveBeenCalledExactlyOnceWith('openrouter', '', STAND_IN);
    expect(onDone).toHaveBeenCalledOnce();
    screen.getByText('Your key is saved');
    expect(document.body.innerHTML).not.toContain(STAND_IN);
  });

  it('says the provider refused the key, never repeats it and saves nothing', async () => {
    createCredential.mockRejectedValue(new Error(`401 for ${STAND_IN}`));
    seed({ version: '1.19.6' });
    mount();

    await sendKey();

    screen.getByText(/didn't take this key/);
    screen.getByText(/^Nothing is saved/);
    expect(document.body.textContent).not.toContain(STAND_IN);
    expect(onDone).not.toHaveBeenCalled();
  });

  it('asks for OpenCode first when it is not on this Mac', () => {
    seed({ version: null });
    mount();

    expect(screen.queryByLabelText(/key/i, { selector: 'input' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /^Install/ }));
    expect(connectProvider).toHaveBeenCalledWith({ providerId: 'openrouter', step: 'install' });
  });
});
