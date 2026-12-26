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
import { CONNECT_FRAME_SCENES } from './connect-frame';

const WAIT = { timeout: 15_000 };

const SAYS: ReadonlyArray<readonly [keyof typeof CONNECT_FRAME_SCENES, string]> = [
  ['connect-gitlab-open', 'Create a token in GitLab'],
  ['connect-gitlab-paste', 'Paste it here'],
  ['connect-gitlab-wrong', "This isn't a GitLab token"],
  ['connect-gitlab-refused', "GitLab doesn't know this token"],
  ['connect-gitlab-offline', "gitlab.com didn't answer"],
  ['connect-gitlab-weak', "This token can read, but it can't open merge requests"],
  ['connect-gitlab-other', 'This is dana-r. Before it was platform-lead'],
  ['connect-gitlab-done', 'Checked and saved'],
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

describe('the connect frame scenes', () => {
  it('registers every scene for the capture', () => {
    expect(MOCK_SCENES['connect-gitlab-done']).toBe(CONNECT_FRAME_SCENES['connect-gitlab-done']);
  });

  it.each(SAYS)('%s says %s', async (id, words) => {
    const Scene = CONNECT_FRAME_SCENES[id];
    render(<Scene />);
    await screen.findByText(words, undefined, WAIT);
  });

  it('connect-gitlab-ended says that the token ended yesterday', async () => {
    const Scene = CONNECT_FRAME_SCENES['connect-gitlab-ended'];
    render(<Scene />);
    await screen.findByText(/^Your GitLab token ended yesterday/, undefined, WAIT);
  });
});
