// @vitest-environment happy-dom
vi.hoisted(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 27, 10, 31, 0));
});

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { YOUR_LIST_SCENES } from './yourList';

const WAIT = { timeout: 8_000 };

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
  vi.spyOn(document, 'hasFocus').mockImplementation(() => true);
});

afterAll(() => {
  vi.useRealTimers();
});

afterEach(() => {
  cleanup();
  clearSceneInvoke();
  vi.restoreAllMocks();
});

type SceneId = keyof typeof YOUR_LIST_SCENES;

type MountParams = {
  readonly id: SceneId;
};

const mount = ({ id }: MountParams): void => {
  const Scene = YOUR_LIST_SCENES[id];
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
};

describe('the Your list scenes', () => {
  it('registers every scene for the capture', () => {
    expect(Object.keys(YOUR_LIST_SCENES).sort()).toEqual(['your-list']);
  });

  it('shows a todo, a reminder and a note, each in its own section', async () => {
    mount({ id: 'your-list' });

    await screen.findByText('Reply to Mara about the payments-api rollout', {}, WAIT);
    screen.getByText('Merge notify-relay #412');
    screen.getByText('Dov wants the rollback steps posted in the channel');
    screen.getByRole('region', { name: 'Notes' });
    screen.getByRole('region', { name: 'Today' });
  });

  it('mounts in the app frame and keeps the page in the body of its page', async () => {
    mount({ id: 'your-list' });

    await screen.findByText('Merge notify-relay #412', {}, WAIT);
    const frame = document.querySelector('[data-studio="yourList"]');
    expect(frame).not.toBeNull();
    const body = screen.getByRole('region', { name: 'Today' }).closest('[data-slot="pane-body"]');
    expect(body).not.toBeNull();
    expect(frame?.contains(body ?? null)).toBe(true);
  });
});
