// @vitest-environment happy-dom

const bridge = vi.hoisted(() => ({ isSilent: false }));

vi.mock('@tauri-apps/api/core', async () => {
  const { sceneInvoke } = await import('../../test/sceneInvoke');
  return {
    invoke: vi.fn((command: string, args?: unknown) =>
      bridge.isSilent ? new Promise<never>(() => undefined) : sceneInvoke({ command, args }),
    ),
  };
});
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { ToastProvider } from '../../shared/components/Toast';
import { ObjectMenuContext } from '../../features/actions/components/ObjectMenuProvider/objectMenuContext';
import { ObjectMenuProvider } from '../../features/actions/components/ObjectMenuProvider';
import { STORE_IMPORT_TIMEOUT_MS, importStore, resetStoryStore } from '../../store/storyHarness';
import { resetWorktreeStatusCache } from '../../store/runtime/worktreeStatuses/cache';
import { clearSceneInvoke } from '../../test/sceneInvoke';
import { MOCK_SCENES } from '../../app/components/MockScene/registry';
import { closeMenu, labelOf, rightClick } from '../../test/rightClickRow';

const SETTLE_MS = 2_000;

type RowCase = {
  readonly row: string;
  readonly scene: string;
  readonly selector: string;
  readonly opens?: string;
  readonly isFirstOnly?: boolean;
};

const ROW_CASES: ReadonlyArray<RowCase> = [
  { row: 'board card', scene: 'board', selector: 'article[data-select-id]', isFirstOnly: true },
  { row: 'project folder', scene: 'c04-session-worktrees', selector: '[data-project-row] > *' },
  {
    row: 'changed file',
    scene: 'branch-files',
    selector: 'li[role="treeitem"][data-tree-row]:not([aria-expanded]) > button',
  },
  { row: 'review comment', scene: 'resolve', selector: 'button[data-thread-id]' },
  {
    row: 'fix comment',
    scene: 'fixcomments-list',
    selector: '[aria-label^="Include the comment by"]',
  },
  { row: 'check run', scene: 'branch-checks', selector: '[data-check-row] button' },
  {
    row: 'branch or pull request',
    scene: 'c04-session-worktrees',
    selector:
      'ul[aria-label$=" worktrees"] > li [data-row-opened], ul[aria-label$=" worktrees"] > li .group\\/row',
  },
  {
    row: 'finished branch',
    scene: 'c04-session-worktrees',
    selector: '[data-finished-fold] ul .group\\/row',
    opens: '[data-finished-fold] > button',
  },
  {
    row: 'linked work',
    scene: 'c04-session-worktrees',
    selector: 'ul[aria-label="Linked work"] > li button',
  },
];

const ROWS_PER_SCENE = 8;
const SCENE_PREFIXES_WITHOUT_OBJECTS: ReadonlyArray<string> = [
  'onboarding',
  'story-bring',
  'c01-grid',
  'run-spine',
  'week-grid',
  'u30-tooltips',
];
const SCENES_WITHOUT_ROWS: ReadonlySet<string> = new Set(['crash-report']);

const ROW_MARKERS = [
  '[data-row]:not([data-row=""])',
  '[data-session-row]',
  '[data-select-id]',
  '[data-list-grid-row]:not([data-row-key="show-all"])',
  '[data-spine-head]',
  '[data-week-block]',
  '[data-week-all-day]',
].join(', ');

const ROWS_WITH_NO_VERB_IN_SOME_STATE =
  '[data-week-block], [data-week-all-day], [data-meeting-row], [data-spine-head], [data-overview-row] *, [data-workspace-row] *';

const SCENE_IDS = Object.keys(MOCK_SCENES)
  .filter(
    (id) =>
      !SCENES_WITHOUT_ROWS.has(id) &&
      !SCENE_PREFIXES_WITHOUT_OBJECTS.some((prefix) => id.startsWith(prefix)),
  )
  .sort();

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  window.getSelection()?.removeAllRanges();
});

beforeAll(async () => {
  await importStore();
  await import('../../features/resolve/components/FixCommentsDrawer');
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  resetWorktreeStatusCache();
  localStorage.clear();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  clearSceneInvoke();
  window.getSelection()?.removeAllRanges();
});

type MountParams = {
  readonly scene: string;
};

const mount = async ({ scene }: MountParams): Promise<void> => {
  const Scene = MOCK_SCENES[scene];
  if (Scene === undefined) {
    throw new Error(`no scene ${scene}`);
  }
  render(
    <ToastProvider>
      <ObjectMenuProvider>
        <Scene />
      </ObjectMenuProvider>
    </ToastProvider>,
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
  });
  expect(screen.queryByText('Something went wrong')).toBeNull();
};

describe('every object row answers right click with our menu', () => {
  it.each(ROW_CASES)('$row rows in $scene', async ({ scene, selector, opens, isFirstOnly }) => {
    await mount({ scene });
    const opener = opens === undefined ? null : document.querySelector<HTMLElement>(opens);
    if (opener !== null) {
      await act(async () => {
        opener.click();
        await vi.advanceTimersByTimeAsync(SETTLE_MS);
      });
    }
    const found = Array.from(document.querySelectorAll(selector));
    const rows = isFirstOnly === true ? found.slice(0, 1) : found;
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      const event = rightClick({ target: labelOf({ row }) });
      expect(event.defaultPrevented, row.textContent ?? '').toBe(true);
      expect(screen.queryByRole('menu'), row.textContent ?? '').not.toBeNull();
      closeMenu();
    }
  });

  it('lets prose the user selected before the right click keep the native menu', async () => {
    await mount({ scene: 'c07-auto-working' });
    const prose = document.querySelector('[data-reading-region] p');
    if (prose === null) {
      throw new Error('the transcript scene shows no prose');
    }
    const range = document.createRange();
    range.selectNodeContents(prose);
    window.getSelection()?.removeAllRanges();
    window.getSelection()?.addRange(range);
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 });
    act(() => {
      prose.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 2 }));
      prose.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(false);
    expect(screen.queryByRole('menu')).toBeNull();
  });
});

const ROWS_WITH_ONLY_THEIR_CLICK = [
  { row: 'other workspace', scene: 'r4-workspace-switcher', selector: '[data-workspace-row]' },
] as const;

describe('a row whose only verb is its click has no menu', () => {
  it.each(ROWS_WITH_ONLY_THEIR_CLICK)('$row in $scene', async ({ scene, selector }) => {
    await mount({ scene });
    const row = document.querySelector(selector);
    if (row === null) {
      throw new Error(`no ${selector} in ${scene}`);
    }
    rightClick({ target: labelOf({ row }) });
    expect(screen.queryByRole('menu')).toBeNull();
  });
});

describe('every row in every mock scene answers right click with our menu', () => {
  beforeEach(() => {
    bridge.isSilent = true;
  });

  afterEach(() => {
    bridge.isSilent = false;
  });

  it.each(SCENE_IDS)('%s', async (id) => {
    const Scene = MOCK_SCENES[id];
    if (Scene === undefined) {
      throw new Error(`no scene ${id}`);
    }
    let opens = 0;
    render(
      <ToastProvider>
        <ObjectMenuContext.Provider
          value={{
            open: () => {
              opens += 1;
            },
          }}
        >
          <Scene />
        </ObjectMenuContext.Provider>
      </ToastProvider>,
    );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SETTLE_MS);
    });
    const silent: Array<string> = [];
    for (const row of Array.from(document.querySelectorAll(ROW_MARKERS)).slice(0, ROWS_PER_SCENE)) {
      if (row.matches(ROWS_WITH_NO_VERB_IN_SOME_STATE)) {
        continue;
      }
      const before = opens;
      document.querySelectorAll('[data-menu-open]').forEach((opener) => {
        opener.removeAttribute('data-menu-open');
      });
      rightClick({ target: labelOf({ row }) });
      if (opens === before && document.querySelector('[data-menu-open]') === null) {
        silent.push(
          `${row.tagName.toLowerCase()} ${row.getAttributeNames().join(' ')}: ${(row.textContent ?? '').slice(0, 40)}`,
        );
      }
    }
    expect(silent).toEqual([]);
  });
});
