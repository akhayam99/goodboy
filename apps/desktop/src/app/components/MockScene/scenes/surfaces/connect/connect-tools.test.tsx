// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { afterEach, beforeAll, beforeEach, describe, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../../store/storyHarness';
import { CONNECT_TOOLS_SCENES } from './connect-tools';

const WAIT = { timeout: 15_000 };

const SAYS: ReadonlyArray<readonly [keyof typeof CONNECT_TOOLS_SCENES, string]> = [
  ['connect-linear-open', 'Create a key in Linear'],
  ['connect-linear-done', "Linear doesn't say if this key can write"],
  ['connect-bitbucket-open', 'read:repository:bitbucket'],
  ['connect-jira-choose', 'Which project?'],
  ['connect-sentry-open', 'event:read'],
  ['connect-chat-need', "Linear isn't connected here"],
  ['connect-slack-weak', "This key can read, but it can't reply"],
  ['connect-slack-no-reactions', "This key can't add reactions"],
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

describe('the tool frame scenes', () => {
  it.each(SAYS)('%s says %s', async (id, words) => {
    const Scene = CONNECT_TOOLS_SCENES[id];
    render(<Scene />);
    await screen.findByText(words, undefined, WAIT);
  });
});
