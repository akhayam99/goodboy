// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../../../test/fakeResizeObserver';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { LEAD_HEAD_BRANCH } from './leadHeadFactsOf';
import { SESSION_HEAD_SCENES } from './session-head';

const VIEW_PX = 600;
const CONTENT_PX = 4000;
const WAIT = { timeout: 20_000 } as const;
const TEST_MS = 30_000;

type SceneName = keyof typeof SESSION_HEAD_SCENES;

beforeAll(async () => {
  await importStore();
  await import('../../BoardSessionView');
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  installFakeResizeObserver();
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    callback(0);
    return 0;
  });
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(CONTENT_PX);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(VIEW_PX);
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  clearSceneInvoke();
});

type MountParams = {
  readonly name: SceneName;
};

const mount = async ({ name }: MountParams): Promise<void> => {
  const Scene = SESSION_HEAD_SCENES[name];
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
  await waitFor(
    () =>
      expect(
        document.querySelector('[data-session-head-frame] [data-page-scroller]'),
      ).not.toBeNull(),
    WAIT,
  );
  expect(screen.queryByText('Something went wrong')).toBeNull();
};

const bandOf = (): HTMLElement => {
  const band = document.querySelector<HTMLElement>('[data-session-head-band]');
  if (band === null) {
    throw new Error('no head band');
  }
  return band;
};

const READ: ReadonlyArray<SceneName> = [
  'session-head-lead-meta',
  'session-head-branch',
  'session-head-branch-light',
];

describe('the session head scenes', () => {
  it.each(READ)(
    '%s keeps the head as it is while the page scrolls',
    async (name) => {
      await mount({ name });
      const viewport = document.querySelector<HTMLElement>(
        '[data-session-head-frame] [data-page-scroller]',
      );
      const band = bandOf();
      const before = band.innerHTML;

      viewport?.dispatchEvent(new WheelEvent('wheel', { deltaY: 900, bubbles: true }));
      if (viewport !== null) {
        viewport.scrollTop = 900;
      }
      viewport?.dispatchEvent(new Event('scroll'));

      expect(band.hasAttribute('data-head-fold')).toBe(false);
      expect(band.getAnimations()).toHaveLength(0);
      expect(band.innerHTML).toBe(before);
    },
    TEST_MS,
  );
});

const META: ReadonlyArray<SceneName> = ['session-head-lead-meta', 'session-head-lead-meta-light'];

const metaOf = (): HTMLElement => {
  const meta = document.querySelector<HTMLElement>('[data-session-head] [data-slot="pane-meta"]');
  if (meta === null) {
    throw new Error('no head meta line');
  }
  return meta;
};

describe('the head meta line', () => {
  it.each(META)(
    '%s shows the branch as a chip that copies its name, and the model by its display name',
    async (name) => {
      const writeText = vi.fn(async () => undefined);
      Object.defineProperty(globalThis.navigator, 'clipboard', {
        configurable: true,
        value: { writeText },
      });
      await mount({ name });
      await waitFor(() => expect(metaOf().querySelector('[data-head-model]')).not.toBeNull(), WAIT);

      const meta = metaOf();
      expect(meta.querySelector('[data-head-model]')?.textContent).toBe('Opus 5.5');
      expect(meta.textContent).not.toContain('claude-opus-5-5');
      const chip = within(meta).getByRole('button', {
        name: `Copy branch name ${LEAD_HEAD_BRANCH}`,
      });
      expect(within(meta).queryByRole('status')?.textContent).toBe('');

      fireEvent.click(chip);

      await waitFor(() => expect(writeText).toHaveBeenCalledWith(LEAD_HEAD_BRANCH), WAIT);
      await waitFor(
        () => expect(within(meta).getByRole('status').textContent).toBe('Copied'),
        WAIT,
      );
    },
    TEST_MS,
  );

  it.each(META)(
    '%s draws one separator between the chip and the model, and none at either end',
    async (name) => {
      await mount({ name });
      await waitFor(() => expect(metaOf().querySelector('[data-head-model]')).not.toBeNull(), WAIT);

      const meta = metaOf();
      const separators = [...meta.querySelectorAll('[aria-hidden="true"]')].filter(
        (node) => node.textContent === '·',
      );
      expect(separators).toHaveLength(1);
      const separator = separators[0] ?? meta;
      const chip = within(meta).getByTestId('branch-chip');
      const model = meta.querySelector('[data-head-model]') ?? meta;
      expect(chip.compareDocumentPosition(separator) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(
        0,
      );
      expect(separator.compareDocumentPosition(model) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(
        0,
      );
      expect(meta.querySelector('[data-head-meta-origin]')).toBeNull();
    },
    TEST_MS,
  );
});
