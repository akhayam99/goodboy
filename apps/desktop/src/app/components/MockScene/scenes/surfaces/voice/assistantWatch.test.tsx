// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { ASSISTANT_WATCH_SCENES } from './assistantWatch';

const WAIT = { timeout: 8_000 };

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
});

afterEach(() => {
  cleanup();
  clearSceneInvoke();
});

describe('the watch scenes', () => {
  it('registers the turn and the list', () => {
    expect(Object.keys(ASSISTANT_WATCH_SCENES).sort()).toEqual([
      'assistant-watch',
      'assistant-watch-list',
    ]);
  });

  it('writes the firing turn by itself and pins the exact step that waits for a yes', async () => {
    const Scene = ASSISTANT_WATCH_SCENES['assistant-watch'];
    render(<Scene />);

    await screen.findByText('Checks of #318 passed. You asked me to merge it then.', {}, WAIT);
    expect(screen.getByText(/you are on Tasks/)).toBeTruthy();
    expect(
      screen.getByRole('group', { name: 'Merge payments-api #318 with a squash into main' }),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Merge #318' })).toBeTruthy();
  });

  it('lists what each watch waits for, what happens then and when it ends', async () => {
    const Scene = ASSISTANT_WATCH_SCENES['assistant-watch-list'];
    render(<Scene />);

    await screen.findByText('Waiting for the checks of #318 to pass', {}, WAIT);
    expect(screen.getByText(/Then: ask you to merge it · ends in 2\dh/)).toBeTruthy();
    expect(screen.getByText('Waiting for the planner to finish')).toBeTruthy();
    expect(screen.getByText(/Then: tell you · ends in 2\dh/)).toBeTruthy();
    expect(screen.getAllByRole('button', { name: /^Stop watching/ })).toHaveLength(2);
    expect(screen.getByRole('button', { name: '2 watching' })).toBeTruthy();
  });
});
