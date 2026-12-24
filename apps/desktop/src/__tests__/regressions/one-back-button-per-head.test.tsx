// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, waitFor } from '@testing-library/react';
import { ArrowLeft, ChevronLeft } from '@goodboy/ui/icons';
import { findGlyphs } from '@goodboy/ui/icons/testing/findGlyphs';
import { Trail } from '@goodboy/ui';
import { ToastProvider } from '../../shared/components/Toast';
import { MOCK_SCENES } from '../../app/components/MockScene/registry';
import { clearSceneInvoke, sceneInvoke } from '../../test/sceneInvoke';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../store/storyHarness';

const SRC = join(__dirname, '..', '..');
const TRAIL = '[data-slot="trail"]';
const BACK_GLYPHS = [ChevronLeft, ArrowLeft];
const BACK_CHARACTERS = /[‹←]/;
const SESSION_SCENE = 'shell';
const SESSION_TABS = '[data-session-head]';
const TAB_HEAD = '[data-session-head][data-head-nav="tabs"]';
const PAGE_HEAD = '[data-session-head][data-head-nav="page"]';
const BACK = '[data-slot="back"]';
const PAGE_SCENES = [
  'session-head-branch',
  'run-page-plan',
  'run-page-agent',
  'run-page-subagent',
  'agentlead',
  'integration-issue-focused',
  'u27-breadcrumbs-after-agent-light',
  'u27-breadcrumbs-after-artifact-light',
] as const;

const KEPT = [
  'SettingsColumnNav.tsx',
  'RepoEntryPanel.tsx',
  'QuestionPager.tsx',
  'HandoffPanel.tsx',
];

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
  window.history.replaceState(null, '', '/?scene=shell');
});

afterEach(() => {
  cleanup();
  clearSceneInvoke();
  window.history.replaceState(null, '', '/');
});

const hasBackGlyph = (trail: Element): boolean =>
  findGlyphs({ root: trail, icons: BACK_GLYPHS }).length > 0 ||
  BACK_CHARACTERS.test(trail.textContent ?? '');

const sourcesOf = (dir: string): ReadonlyArray<string> =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      return sourcesOf(path);
    }
    return name.endsWith('.tsx') && !name.includes('.test.') ? [path] : [];
  });

type ActionsParams = {
  readonly source: string;
};

const paneShellActionsOf = ({ source }: ActionsParams): ReadonlyArray<string> => {
  const found: Array<string> = [];
  let from = source.indexOf('<PaneShell');
  while (from !== -1) {
    const open = source.indexOf('actions={', from);
    const close = source.indexOf('>', from);
    if (open !== -1 && (close === -1 || open < close || source.indexOf('{', from) < close)) {
      let depth = 0;
      let end = open + 'actions='.length;
      for (; end < source.length; end += 1) {
        depth += source[end] === '{' ? 1 : source[end] === '}' ? -1 : 0;
        if (depth === 0) {
          break;
        }
      }
      found.push(source.slice(open, end + 1));
    }
    from = source.indexOf('<PaneShell', from + 1);
  }
  return found;
};

describe('one back button per head', () => {
  it('draws no back glyph in a trail or on the session tabs, and names every back glyph Back', async () => {
    const Scene = MOCK_SCENES[SESSION_SCENE];
    if (Scene === undefined) {
      throw new Error(`no scene ${SESSION_SCENE}`);
    }
    render(
      <ToastProvider>
        <Scene />
      </ToastProvider>,
    );

    await waitFor(() => expect(document.querySelector(SESSION_TABS)).not.toBeNull(), {
      timeout: 4_000,
    });
    expect(Array.from(document.querySelectorAll(TRAIL)).filter(hasBackGlyph)).toEqual([]);
    expect(document.querySelector(`${TAB_HEAD} ${BACK}`)).toBeNull();
    const glyphs = findGlyphs({ root: document, icons: BACK_GLYPHS });
    expect(glyphs.some((glyph) => glyph.closest(TAB_HEAD) !== null)).toBe(false);
    expect(
      glyphs.some((glyph) => glyph.closest(SESSION_TABS) !== null && glyph.closest(BACK) === null),
    ).toBe(false);
    for (const glyph of glyphs) {
      const button = glyph.closest('button');
      const label = button?.getAttribute('aria-label') ?? '';
      expect(label).toMatch(
        button?.hasAttribute('data-nav-arrow') === true ? /^(Back|Forward)(: |$)/ : /^Back to /,
      );
    }
  });

  it.each(PAGE_SCENES)(
    'draws one back button on %s, first in the head, with no other button left of the title',
    async (name) => {
      window.history.replaceState(null, '', `/?scene=${name}`);
      const Scene = MOCK_SCENES[name];
      if (Scene === undefined) {
        throw new Error(`no scene ${name}`);
      }
      render(
        <ToastProvider>
          <Scene />
        </ToastProvider>,
      );

      await waitFor(() => expect(document.querySelector(PAGE_HEAD)).not.toBeNull(), {
        timeout: 4_000,
      });
      const heads = document.querySelectorAll(SESSION_TABS);
      expect(heads).toHaveLength(1);
      const head = heads[0];
      const backs = head?.querySelectorAll(BACK);
      expect(backs).toHaveLength(1);
      expect(findGlyphs({ root: head, icons: BACK_GLYPHS })).toHaveLength(1);
      const buttons = [...(head?.querySelectorAll('button') ?? [])];
      expect(buttons[0]).toBe(backs?.[0]);
      const title = head?.querySelector('h1') ?? null;
      const beforeTitle = buttons.filter(
        (button) =>
          title !== null &&
          !title.contains(button) &&
          (button.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
      );
      expect(beforeTitle).toHaveLength(title === null ? 0 : 1);
      expect(head?.querySelector('[data-testid="overview-title"]')).toBeNull();
    },
  );

  it('draws the back button of a page in the session head alone', () => {
    const users = sourcesOf(SRC)
      .filter((path) => /<BackButton\b/.test(readFileSync(path, 'utf8')))
      .map((path) => path.slice(SRC.length + 1));

    expect(users).toEqual(['app/components/SessionHead/SessionPageHead/index.tsx']);
  });

  it('fails on a fixture trail that carries a chevron-left before its segments', () => {
    const { container } = render(
      <div>
        <ChevronLeft aria-hidden />
        <Trail segments={[{ id: 'runs', label: 'Runs', icon: ChevronLeft }]} />
      </div>,
    );
    const trail = container.querySelector(TRAIL);

    if (trail === null) {
      throw new Error('no trail drawn');
    }
    expect(hasBackGlyph(trail)).toBe(true);
  });

  it('keeps ArrowLeft out of every PaneShell actions slot outside the kept pages', () => {
    const offenders = sourcesOf(join(SRC, 'features'))
      .filter((path) => !KEPT.some((name) => path.endsWith(name)))
      .filter((path) =>
        paneShellActionsOf({ source: readFileSync(path, 'utf8') }).some((actions) =>
          actions.includes('ArrowLeft'),
        ),
      )
      .map((path) => path.slice(SRC.length + 1));

    expect(offenders).toEqual([]);
  });
});
