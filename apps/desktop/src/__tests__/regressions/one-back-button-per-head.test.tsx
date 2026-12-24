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
import { ToastProvider } from '../../shared/components/Toast';
import { MOCK_SCENES } from '../../app/components/MockScene/registry';
import { pageHeadFaults } from '../../test/pageHeadFaults';
import { clearSceneInvoke, sceneInvoke } from '../../test/sceneInvoke';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../store/storyHarness';

const SRC = join(__dirname, '..', '..');
const UI_SRC = join(SRC, '..', '..', '..', 'packages', 'ui', 'src');
const BACK_GLYPHS = [ChevronLeft, ArrowLeft];
const SESSION_SCENE = 'shell';
const SESSION_TABS = '[data-session-head]';
const TAB_HEAD = '[data-session-head][data-head-nav="tabs"]';
const PAGE_HEAD = '[data-slot="page-head"]';
const BACK = '[data-slot="back"]';
const TITLED_SCENES = [
  'brand-codex',
  'branch-pr-github',
  'c12-issue-full',
  'impact',
  'meeting-notes',
  'meetings-list',
  'u26-nogit-changes-list-light',
  'u36-p19b-disconnected',
  'u37-artifact-report-scrolled-light',
  'u50-activity-dark',
  'your-list',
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
  it('draws no back glyph on the session tabs, and names every back glyph Back', async () => {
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

  it.each(TITLED_SCENES)('draws one back button and one title of one line on %s', async (name) => {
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

    await waitFor(() => expect(document.querySelector(`${PAGE_HEAD} h1`)).not.toBeNull(), {
      timeout: 4_000,
    });
    expect(document.querySelector(`${PAGE_HEAD} ${BACK}`)).not.toBeNull();
    expect(pageHeadFaults({ root: document })).toEqual([]);
  });

  it('leaves the back button of a page to the one shared head', () => {
    const users = [...sourcesOf(SRC), ...sourcesOf(UI_SRC)].filter((path) =>
      /<BackButton\b/.test(readFileSync(path, 'utf8')),
    );

    expect(users).toEqual([join(UI_SRC, 'components', 'PageHead.tsx')]);
  });

  it.each([
    [
      'a second back button',
      '<header data-slot="page-head"><button data-slot="back">Lead</button><button data-slot="back">Runs</button><h1 class="truncate">Plan</h1></header>',
      ['2 back buttons in one head'],
    ],
    [
      'a button before the title',
      '<header data-slot="page-head"><button data-slot="back">Lead</button><button aria-label="Close">x</button><h1 class="truncate">Plan</h1></header>',
      ['a second button left of the title: Close'],
    ],
    [
      'a back button on the line of the title',
      '<header data-slot="page-head"><div data-slot="pane-title-row"><button data-slot="back">Lead</button><h1 class="truncate">Plan</h1></div></header>',
      ['the back button is on the line of the title'],
    ],
    [
      'a title that wraps',
      '<header data-slot="page-head"><button data-slot="back">Lead</button><h1>Plan</h1></header>',
      ['the title can take two lines'],
    ],
    [
      'a back button on its own',
      '<div><button data-slot="back">Lead</button></div>',
      ['a back button outside a page head: Lead'],
    ],
    [
      'a session page with no head',
      '<div data-session-head="" data-head-nav="page"></div>',
      ['a page below a tab with no page head'],
    ],
  ])('fails on %s', (_name, html, faults) => {
    const root = document.createElement('div');
    root.innerHTML = html;

    expect(pageHeadFaults({ root })).toEqual(faults);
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
