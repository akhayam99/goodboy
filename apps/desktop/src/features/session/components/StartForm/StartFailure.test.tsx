// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { StartFailure } from './StartFailure';

const PROVIDER_MISSING = 'Connect Claude, Codex, Cursor or Gemini to use the Lead.';
const OPEN_FAILURE = 'The payments-api project could not be opened.';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

const mount = ({ error }: { readonly error: string }) =>
  render(
    <ToastProvider>
      <StartFailure error={error} />
    </ToastProvider>,
  );

const stubClipboard = ({ writeText }: { readonly writeText: (text: string) => Promise<void> }) =>
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });

describe('the start failure', () => {
  it('offers Connect a provider as the one primary when no provider is connected, and opens Connections', () => {
    mount({ error: PROVIDER_MISSING });

    const alert = screen.getByRole('alert');
    const connect = within(alert).getByRole('button', { name: 'Connect a provider' });
    expect(connect.dataset.variant).toBe('primary');
    expect(within(alert).queryByRole('button', { name: 'Copy details' })).toBeNull();

    fireEvent.click(connect);

    expect(useAppStore.getState().appStudio).toEqual({ kind: 'connections', focus: null });
  });

  it('copies the details of any other start failure', async () => {
    const writeText = vi.fn(async () => undefined);
    stubClipboard({ writeText });
    mount({ error: OPEN_FAILURE });

    const copy = screen.getByRole('button', { name: 'Copy details' });
    expect(copy.dataset.variant).toBe('secondary');
    expect(screen.queryByRole('button', { name: 'Connect a provider' })).toBeNull();
    fireEvent.click(copy);

    await waitFor(() => expect(writeText).toHaveBeenCalledWith(OPEN_FAILURE));
    expect(useAppStore.getState().appStudio).not.toEqual({ kind: 'connections', focus: null });
  });

  it('says so when the clipboard refuses the details', async () => {
    stubClipboard({
      writeText: vi.fn(async () => {
        throw new Error('denied');
      }),
    });
    mount({ error: OPEN_FAILURE });

    fireEvent.click(screen.getByRole('button', { name: 'Copy details' }));

    await screen.findByText('Copy failed');
  });
});
