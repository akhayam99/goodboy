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
import { WORKTREE_PLACE_SCENES } from './WorktreePlaceScenes';

const WAIT = { timeout: 15_000 };

const SEEN = {
  'worktree-place-default': 'In each repository, under .goodboy/worktrees',
  'worktree-place-chosen': '/Volumes/Harborline/worktrees',
  'worktree-place-away': /This folder isn't there now/,
} as const satisfies Readonly<Record<keyof typeof WORKTREE_PLACE_SCENES, string | RegExp>>;

type SceneId = keyof typeof WORKTREE_PLACE_SCENES;

const IDS: ReadonlyArray<SceneId> = [
  'worktree-place-default',
  'worktree-place-chosen',
  'worktree-place-away',
];

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
  window.history.replaceState(null, '', '/');
});

describe('the folder for new worktrees scenes', () => {
  it.each(IDS)('%s shows where new worktrees go', async (id) => {
    const Scene = WORKTREE_PLACE_SCENES[id];
    expect(MOCK_SCENES[id]).toBe(Scene);
    render(<Scene />);

    expect(await screen.findByText(SEEN[id], undefined, WAIT)).toBeDefined();
    screen.getByRole('button', { name: 'Change' });
    expect(screen.queryAllByRole('button', { name: 'Forget worktree' })).toHaveLength(
      id === 'worktree-place-away' ? 1 : 0,
    );
  });
});
