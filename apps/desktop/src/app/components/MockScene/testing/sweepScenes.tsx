import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { ObjectMenuContext } from '../../../../features/actions/components/ObjectMenuProvider/objectMenuContext';
import { ToastProvider } from '../../../../shared/components/Toast';
import { resetWorktreeStatusCache } from '../../../../store/runtime/worktreeStatuses/cache';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../store/storyHarness';
import { pageHeadFaults } from '../../../../test/pageHeadFaults';
import { sceneShareOf } from '../../../../test/sceneShareOf';
import { MOCK_SCENES } from '../registry';
import { silentRowsOf } from './silentRowsOf';

const SETTLE_MS = 10_000;
const CRASH_SCENE = 'crash-report';
const INTENTIONAL_CRASH = 'fetch failed: Authorization';
const FILLED =
  'button[data-variant="primary"]:not([data-intent="caution"]):not([data-intent="destructive"])';
const TONED_FILLED =
  'button[data-variant="primary"][data-intent="caution"]:not([data-confirm-action]), button[data-variant="primary"][data-intent="destructive"]:not([data-confirm-action])';
const ROWS = 'header, [role="row"], [role="listitem"]';
const SCENE_OF_EVERY_INTENT = 'action-intents';
const SCENE_PREFIXES_WITHOUT_OBJECTS: ReadonlyArray<string> = [
  'onboarding',
  'story-bring',
  'c01-grid',
  'week-grid',
  'u30-tooltips',
];

type IdParams = {
  readonly id: string;
};

const hasObjects = ({ id }: IdParams): boolean =>
  !SCENE_PREFIXES_WITHOUT_OBJECTS.some((prefix) => id.startsWith(prefix));

const expectNoCrash = (): void => {
  expect(document.body.textContent?.trim() ?? '').not.toBe('');
  expect(document.body.textContent).not.toContain('Something went wrong');
};

const expectOneFilledButtonPerRow = ({ id }: IdParams): void => {
  const crowded = Array.from(document.querySelectorAll(ROWS)).filter(
    (row) => row.querySelectorAll(FILLED).length > 1,
  );
  expect(
    crowded.map((row) => row.textContent?.slice(0, 60)),
    'one filled button per row and header',
  ).toEqual([]);
  if (id !== SCENE_OF_EVERY_INTENT) {
    expect(document.querySelectorAll(TONED_FILLED).length, 'no filled toned button').toBe(0);
  }
};

type SweepParams = {
  readonly share: string;
};

export const sweepScenes = ({ share }: SweepParams): void => {
  beforeAll(async () => {
    await importStore();
  }, STORE_IMPORT_TIMEOUT_MS);

  beforeEach(async () => {
    await resetStoryStore();
    resetWorktreeStatusCache();
    const logError = console.error;
    vi.spyOn(console, 'error').mockImplementation((...args: ReadonlyArray<unknown>) => {
      if (!args.map(String).join(' ').includes(INTENTIONAL_CRASH)) {
        logError(...args);
      }
    });
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    window.getSelection()?.removeAllRanges();
  });

  describe(`every mock scene, share ${share}`, () => {
    it.each(sceneShareOf({ ids: Object.keys(MOCK_SCENES).sort(), share }))('%s', async (id) => {
      const Scene = MOCK_SCENES[id];
      if (Scene === undefined) {
        throw new Error(`no scene ${id}`);
      }
      let opens = 0;
      const open = (): void => {
        opens += 1;
      };
      render(
        <ToastProvider>
          <ObjectMenuContext.Provider value={{ open }}>
            <Scene />
          </ObjectMenuContext.Provider>
        </ToastProvider>,
      );
      await act(async () => {
        await vi.advanceTimersByTimeAsync(SETTLE_MS);
      });

      expect(pageHeadFaults({ root: document }), 'one back button per page').toEqual([]);
      if (id === CRASH_SCENE) {
        expect(document.body.textContent?.trim() ?? '').not.toBe('');
        return;
      }
      expectNoCrash();
      expectOneFilledButtonPerRow({ id });
      if (hasObjects({ id })) {
        expect(silentRowsOf({ countOpens: () => opens }), 'a row without our menu').toEqual([]);
      }
    });
  });
};
