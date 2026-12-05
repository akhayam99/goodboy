// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../test/fakeResizeObserver';
import { clearSceneInvoke, sceneInvoke } from '../../../../test/sceneInvoke';
import {
  BIG_SESSION_ID,
  BIG_SESSION_SIZE,
  seedBigSession,
} from '../../../../app/components/MockScene/scenes/u47/bigSessionSeed';
import { AutoReleaseContext } from '../../../auto/autoReleaseContext';
import { ActivityPage } from './ActivityPage';
import { LOG_PAGE_ROWS } from './logPageOf';

const SETTLE_MS = 2_000;
const OLDER = `Show ${LOG_PAGE_ROWS} older rows`;

let useAppStore: Awaited<ReturnType<typeof importStore>>;

beforeAll(async () => {
  installFakeResizeObserver();
  Element.prototype.scrollIntoView = vi.fn();
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  clearSceneInvoke();
  storySpies.tauriInvoke.mockImplementation((command, args) => {
    if (typeof command !== 'string') {
      throw new Error('The scene command must be a string.');
    }
    return sceneInvoke({ command, args });
  });
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  clearSceneInvoke();
});

const logRowCount = (): number => document.querySelectorAll('[data-log-row]').length;

const mountLog = async (): Promise<HTMLElement> => {
  seedBigSession();
  const session = useAppStore.getState().sessions.find((item) => item.id === BIG_SESSION_ID);
  if (session === undefined) {
    throw new Error('The seed must hold the session');
  }
  render(
    <ToastProvider>
      <AutoReleaseContext.Provider value>
        <ActivityPage session={session} />
      </AutoReleaseContext.Provider>
    </ToastProvider>,
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
  });
  return screen.getByRole('region', { name: 'Log entries' });
};

describe('the Activity page of a session with 171 agents', () => {
  it('seeds a session of the size that froze the overview', async () => {
    await mountLog();

    const agents = useAppStore.getState().sessionPhaseRuns[BIG_SESSION_ID] ?? [];
    expect(agents.length).toBeGreaterThanOrEqual(
      BIG_SESSION_SIZE.parents + BIG_SESSION_SIZE.children,
    );
  });

  it('draws one page of the log and offers the older rows', async () => {
    const log = await mountLog();

    const older = within(log).getByRole('button', { name: OLDER });

    expect(logRowCount()).toBe(LOG_PAGE_ROWS);
    expect(older.hasAttribute('disabled')).toBe(false);
  });

  it('draws the next page when the older rows are asked for', async () => {
    const log = await mountLog();

    await act(async () => {
      fireEvent.click(within(log).getByRole('button', { name: OLDER }));
      await vi.advanceTimersByTimeAsync(SETTLE_MS);
    });

    expect(logRowCount()).toBe(LOG_PAGE_ROWS * 2);
  });
});
