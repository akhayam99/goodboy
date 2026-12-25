// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../../../../store/storyHarness';
import { canTestConnection } from '../../../../../canTestConnection';
import { ConnectionTest } from './index';

let store: StoryStore;
beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);
beforeEach(async () => {
  await resetStoryStore();
  stubStoryInvoke({ log_provider_standing: null });
});
afterEach(cleanup);

const infoOf = ({ id }: { readonly id: 'cursor' | 'gemini' | 'openrouter' }) => {
  const info = store.getState().providers.find((provider) => provider.id === id);
  if (info === undefined) {
    throw new Error(`Missing ${id}`);
  }
  return info;
};

it('holds no button of its own, only the row and the result of the last test', () => {
  render(
    <ConnectionTest info={infoOf({ id: 'cursor' })}>
      <span>Signed in</span>
    </ConnectionTest>,
  );

  expect(screen.getByText('Signed in')).toBeDefined();
  expect(screen.queryByRole('button')).toBeNull();
});

it('shows a failure in plain words with the raw text one click away, then the answer time after a good test', async () => {
  const info = infoOf({ id: 'cursor' });
  render(
    <ConnectionTest info={info}>
      <span>Signed in</span>
    </ConnectionTest>,
  );
  stubStoryInvoke({
    provider_test_connection: {
      ok: false,
      millis: 50,
      outcome: 'refused',
      secs: null,
      detail: 'Not logged in\nPrivate diagnostic',
    },
  });
  await act(async () => {
    await store.getState().testProviderConnection({ providerId: 'cursor' });
  });
  expect(screen.getByText("Cursor isn't signed in.")).toBeDefined();
  expect(screen.queryByText(/Private diagnostic/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Details' }));
  expect(screen.getByText(/Private diagnostic/)).toBeDefined();

  stubStoryInvoke({
    provider_test_connection: {
      ok: true,
      millis: 800,
      outcome: 'answered',
      secs: null,
      detail: '',
    },
  });
  await act(async () => {
    await store.getState().testProviderConnection({ providerId: 'cursor' });
  });
  expect(screen.getByText('Cursor answered in 0.8 s.')).toBeDefined();
});

it.each([
  ['timed_out', 15, '', "Cursor didn't answer in 15 s."],
  ['empty', null, '', 'Cursor returned no models.'],
  ['unsupported', null, '', 'Cursor has no account test.'],
])('writes the %s outcome as a sentence the app owns', async (outcome, secs, detail, sentence) => {
  render(
    <ConnectionTest info={infoOf({ id: 'cursor' })}>
      <span>Signed in</span>
    </ConnectionTest>,
  );
  stubStoryInvoke({
    provider_test_connection: { ok: false, millis: 15000, outcome, secs, detail },
  });
  await act(async () => {
    await store.getState().testProviderConnection({ providerId: 'cursor' });
  });

  screen.getByText(sentence);
});

it('knows which providers have an account call to test', () => {
  expect(canTestConnection({ providerId: 'anthropic' })).toBe(true);
  expect(canTestConnection({ providerId: 'codex' })).toBe(true);
  expect(canTestConnection({ providerId: 'cursor' })).toBe(true);
  expect(canTestConnection({ providerId: 'gemini' })).toBe(true);
  expect(canTestConnection({ providerId: 'openrouter' })).toBe(false);
});

it('shows no result line for a provider without an account call', () => {
  render(
    <ConnectionTest info={infoOf({ id: 'openrouter' })}>
      <span>Signed in</span>
    </ConnectionTest>,
  );

  expect(screen.queryByRole('status')).toBeNull();
});
