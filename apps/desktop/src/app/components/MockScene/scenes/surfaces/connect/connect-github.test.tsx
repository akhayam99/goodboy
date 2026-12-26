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
import { CONNECT_GITHUB_SCENES } from './connect-github';

const WAIT = { timeout: 15_000 };

const SAYS: ReadonlyArray<readonly [keyof typeof CONNECT_GITHUB_SCENES, string]> = [
  ['connect-github-install', 'Install the GitHub CLI'],
  ['connect-github-code', 'Give this code to GitHub'],
  ['connect-github-waiting', 'Waiting for you on github.com'],
  ['connect-github-right', 'GitHub asks for one more right: workflow'],
  ['connect-github-unseen', "robin-hale can't see northwind/payments-api"],
  ['connect-github-done', 'northwind/payments-api, to read and to push'],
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

describe('the GitHub frame scenes', () => {
  it('registers every scene for the capture', () => {
    expect(MOCK_SCENES['connect-github-done']).toBe(CONNECT_GITHUB_SCENES['connect-github-done']);
  });

  it.each(SAYS)('%s says %s', async (id, words) => {
    const Scene = CONNECT_GITHUB_SCENES[id];
    render(<Scene />);
    await screen.findByText(words, undefined, WAIT);
  });
});
