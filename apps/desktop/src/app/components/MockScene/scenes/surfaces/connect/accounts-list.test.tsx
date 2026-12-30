// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../../store/storyHarness';
import { MOCK_SCENES } from '../../../registry';
import { ACCOUNTS_LIST_SCENES } from './accounts-list';

const WAIT = { timeout: 15_000 };

const SAYS: ReadonlyArray<readonly [keyof typeof ACCOUNTS_LIST_SCENES, string]> = [
  ['accounts-list', 'Also connects to'],
  ['accounts-repair', 'Key missing'],
  ['accounts-first', 'Found on this Mac'],
  ['accounts-no-workspace', 'Open a workspace to connect tools.'],
  ['accounts-refused', 'Nobody you allowed is in your order.'],
];

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

describe('the Accounts scenes', () => {
  it('registers every scene for the capture', () => {
    expect(MOCK_SCENES['accounts-list']).toBe(ACCOUNTS_LIST_SCENES['accounts-list']);
  });

  it.each(SAYS)('%s says %s', async (id, words) => {
    const Scene = ACCOUNTS_LIST_SCENES[id];
    render(<Scene />);
    await screen.findByText(words, undefined, WAIT);
  });
});
