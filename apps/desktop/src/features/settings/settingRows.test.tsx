// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { aWorkflowRun } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../store/storyHarness';
import { clearSceneInvoke, sceneInvoke } from '../../test/sceneInvoke';
import { SettingsFrame } from '../../app/components/MockScene/scenes/audit/SettingsFrame';
import { seedStorageScene } from '../../app/components/MockScene/scenes/brand/StorageScene';
import { WorkspacePageScene } from '../../app/components/MockScene/scenes/surfaces/workspace-page/WorkspacePageScene';
import { settingsDirectory } from './components/SettingsStudio/settingsDirectory';
import { settingsPaletteEntries, SETTING_ROW_KEY_PREFIX } from './settingsPaletteEntries';
import type { RulesSection } from '../workspace/rulesSection';
import { SETTING_ROWS, type SettingRowPage } from './settingRows';
import { SETTING_VOICE_REPLY } from './settings';

const SETTLE_MS = 2_000;

const pageId = (page: SettingRowPage): string =>
  page.scope === 'app' ? `app:${page.section}` : `workspace:${page.tab}:${page.section ?? ''}`;

const isRulesPage = (page: SettingRowPage): boolean =>
  page.scope === 'workspace' && page.tab === 'rules';

const PAGES: ReadonlyArray<SettingRowPage> = [
  ...new Map(
    SETTING_ROWS.filter((row) => !isRulesPage(row.page)).map(
      (row) => [pageId(row.page), row.page] as const,
    ),
  ).values(),
];

const KEYS: ReadonlySet<string> = new Set(SETTING_ROWS.map((row) => row.key));

const UNANCHORED: ReadonlySet<string> = new Set([
  'pair-iphone',
  'your-job',
  'about-work',
  'working-rules',
  'explain-more',
]);

const BEHIND_DISCLOSURE: ReadonlySet<string> = new Set([
  'reply-template-fixed',
  'reply-template-no-change',
  'workspace-name',
]);

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
  await import('./components/SettingsStudio');
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) =>
    sceneInvoke({ command: String(command), args }),
  );
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  cleanup();
  clearSceneInvoke();
});

const FOLDED: ReadonlySet<string> = new Set(['reply-template-fixed']);

type MountParams = {
  readonly page: SettingRowPage;
  readonly row?: string;
};

const mountPage = async ({ page, row }: MountParams): Promise<Element> => {
  const folded = SETTING_ROWS.find(
    (entry) => pageId(entry.page) === pageId(page) && FOLDED.has(entry.key),
  );
  const focusRow = row ?? folded?.key;
  const { container } =
    page.scope === 'app'
      ? render(
          <SettingsFrame
            focus={focusRow === undefined ? page : { ...page, row: focusRow }}
            seed={seedPage}
          />,
        )
      : render(
          <WorkspacePageScene
            tab={page.tab}
            {...(page.section !== null && { section: page.section })}
            {...(focusRow !== undefined && { row: focusRow })}
            seed={seedPage}
          />,
        );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
  });
  const detail =
    page.scope === 'app' ? container.querySelector('[data-settings-detail]') : container;
  if (detail === null) {
    throw new Error(`no settings detail for ${pageId(page)}`);
  }
  return detail;
};

type TextsParams = {
  readonly detail: Element;
};

const textsOf = ({ detail }: TextsParams): ReadonlySet<string> => {
  const walker = document.createTreeWalker(detail, NodeFilter.SHOW_TEXT);
  const texts = new Set(
    [...detail.querySelectorAll('label, span, p')].map((node) => node.textContent?.trim() ?? ''),
  );
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    texts.add(node.textContent?.trim() ?? '');
  }
  return texts;
};

const seedPage = (): void => {
  seedStorageScene();
  const [first, ...rest] = useAppStore.getState().sessions;
  const planRun = aWorkflowRun({ executionMode: 'dynamic' });
  useAppStore.setState({
    settings: { ...useAppStore.getState().settings, [SETTING_VOICE_REPLY]: 'true' },
    loadProjectGitStatus: async () => undefined,
    sessions:
      first === undefined
        ? []
        : [{ ...first, workflowRuns: [...first.workflowRuns, planRun] }, ...rest],
  });
};

describe('setting rows registry', () => {
  it.each([
    { scope: 'app', section: 'general', row: 'theme' },
    { scope: 'workspace', section: 'branches', row: 'branch-name' },
  ] as const)('opens $section and lights the $row row itself', async (focus) => {
    const { container } =
      focus.scope === 'app'
        ? render(<SettingsFrame focus={focus} seed={seedPage} />)
        : render(
            <WorkspacePageScene
              tab="rules"
              section={focus.section}
              row={focus.row}
              seed={seedPage}
            />,
          );
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });

    const lit = container.querySelector<HTMLElement>(`[data-anchor="${focus.row}"]`);
    expect(lit?.dataset.highlighted).toBe('');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(SETTLE_MS);
    });
    expect(lit?.dataset.highlighted).toBeUndefined();
  });

  it('keeps every This Mac row on its page and sends every workspace row to its tab', () => {
    expect(SETTING_ROWS.map((row) => `${row.key}:${pageId(row.page)}`)).toEqual(
      expect.arrayContaining([
        'theme:app:general',
        'open-editor:app:devtools',
        'links-open:app:devtools',
        'reopen-last:app:general',
        'call-chip:app:voice',
        'check-origin:app:devtools',
        'search-index:app:storage',
        'search-rebuild:app:storage',
        'search-leave-out:app:storage',
        'background-download:app:backup',
        'provider-order:workspace:models:',
        'models-by-weight:workspace:models:',
        'lead-model:workspace:models:',
        'models-in-workflows:workspace:models:',
        'workspace-name:workspace:projects:',
        'disconnect-workspace:workspace:projects:',
        'stops-for-ok:workspace:rules:initiative',
        'pull-request-from:workspace:rules:initiative',
        'spend-limit:workspace:rules:initiative',
        'preferred-language:workspace:rules:about-you',
      ]),
    );
  });

  it('gives every row a unique key', () => {
    expect(KEYS.size).toBe(SETTING_ROWS.length);
  });

  it.each(PAGES.map((page) => ({ id: pageId(page), page })))(
    'renders every registry row of $id, and every rendered row is in the registry',
    async ({ page }) => {
      const detail = await mountPage({ page });
      const texts = textsOf({ detail });
      const rows = SETTING_ROWS.filter((row) => pageId(row.page) === pageId(page));
      const expected = rows.filter((row) => !BEHIND_DISCLOSURE.has(row.key));

      expect(expected.filter((row) => !texts.has(row.label)).map((row) => row.key)).toEqual([]);
      const anchored = [...detail.querySelectorAll<HTMLElement>('[data-anchor]')].map(
        (node) => node.dataset.anchor ?? '',
      );
      expect(anchored.filter((key) => !KEYS.has(key))).toEqual([]);
      expect(
        expected
          .filter((row) => !UNANCHORED.has(row.key) && !anchored.includes(row.key))
          .map((row) => row.key),
      ).toEqual([]);

      for (const row of rows.filter((candidate) => BEHIND_DISCLOSURE.has(candidate.key))) {
        cleanup();
        const opened = await mountPage({ page, row: row.key });
        expect(textsOf({ detail: opened }).has(row.label)).toBe(true);
        expect(opened.querySelector(`[data-anchor="${row.key}"]`)).not.toBeNull();
      }
    },
  );
});

const RULES_ROWS = SETTING_ROWS.filter((row) => isRulesPage(row.page));

const rulesSectionOf = (row: (typeof SETTING_ROWS)[number]): RulesSection | null =>
  row.page.scope === 'workspace' ? row.page.section : null;

const RULES_SECTIONS: ReadonlyArray<RulesSection> = [
  ...new Set(
    RULES_ROWS.flatMap((row) => {
      const section = rulesSectionOf(row);
      return section === null ? [] : [section];
    }),
  ),
];

const NOT_SHOWN_AT_REST: ReadonlySet<string> = new Set([
  'reply-template-fixed',
  'reply-template-no-change',
  'edit-posted-reply',
]);

describe('setting rows that live on the Rules tab', () => {
  it('puts every Rules row in one of the six sections', () => {
    expect([...RULES_SECTIONS].sort()).toEqual([
      'about-you',
      'branches',
      'initiative',
      'instructions',
      'permissions',
      'review-replies',
    ]);
    expect(RULES_ROWS.map((row) => row.key)).toEqual(
      expect.arrayContaining([
        'stops-for-ok',
        'pull-request-from',
        'spend-limit',
        'default-permission-mode',
        'reply-length',
        'preferred-language',
        'branch-name',
        'instructions',
        'merging',
        'commit-style',
      ]),
    );
  });

  it.each(RULES_SECTIONS.map((section) => ({ section })))(
    'shows every row of $section with its label and its anchor',
    async ({ section }) => {
      const { container } = render(<WorkspacePageScene tab="rules" section={section} />);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(SETTLE_MS);
      });
      const rows = RULES_ROWS.filter(
        (row) => rulesSectionOf(row) === section && !NOT_SHOWN_AT_REST.has(row.key),
      );
      const texts = textsOf({ detail: container });
      const anchored = [...container.querySelectorAll<HTMLElement>('[data-anchor]')].map(
        (node) => node.dataset.anchor ?? '',
      );

      expect(rows.filter((row) => !texts.has(row.label)).map((row) => row.key)).toEqual([]);
      expect(
        rows
          .filter((row) => !UNANCHORED.has(row.key) && !anchored.includes(row.key))
          .map((row) => row.key),
      ).toEqual([]);
    },
  );

  it('still finds each moved row by its old words, its band and its help', () => {
    const entries = settingsPaletteEntries({
      groups: settingsDirectory({
        status: {
          subtitles: {
            updatesText: undefined,
            updatesTone: undefined,
            storageText: undefined,
            storageTone: undefined,
          },
        },
      }),
      hasWorkspace: true,
      open: vi.fn(),
      openWorkspace: vi.fn(),
    });

    for (const row of RULES_ROWS) {
      const entry = entries.find(
        (candidate) => candidate.key === `${SETTING_ROW_KEY_PREFIX}${row.key}`,
      );
      expect(entry?.label).toBe(row.label);
      for (const word of [...row.formerNames, row.help, ...(row.band === null ? [] : [row.band])]) {
        expect(entry?.secondary).toContain(word);
      }
    }
    const level = SETTING_ROWS.find((row) => row.key === 'stops-for-ok');
    expect(level?.formerNames).toContain('Asks you');
    const limit = SETTING_ROWS.find((row) => row.key === 'spend-limit');
    expect(limit?.band).toBe('Spend');
    expect(rulesSectionOf(SETTING_ROWS.find((row) => row.key === 'pull-request-from')!)).toBe(
      'initiative',
    );
    const answers = SETTING_ROWS.find((row) => row.key === 'reply-length');
    expect(answers?.formerNames).toContain('Replies');
  });
});
