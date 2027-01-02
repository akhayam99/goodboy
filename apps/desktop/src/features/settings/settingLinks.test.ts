// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import { NAMES } from '../../shared/utils/names';
import { SETTINGS_SECTIONS } from '../commands/map/settingsSections';
import { pushStyleNote } from '../resolve/reviewPushCopy';
import { openStorage } from '../storage/openStorage';
import { openWorkspacePage } from '../workspace/openWorkspacePage';
import { workspaceAddressOf } from '../workspace/workspaceAddressOf';
import { FIELD_PAGE } from './pageKeys';
import { openModelsSettings } from './openModelsSettings';
import { openRunDefaults } from './openRunDefaults';
import { SETTING_ROWS } from './settingRows';

const HARBORLINE = aWorkspace({ name: 'Harborline' });

let useAppStore: StoryStore;

const pageOfRow = (key: string) => SETTING_ROWS.find((row) => row.key === key)?.page;

const openedPage = () => {
  const studio = useAppStore.getState().appStudio;
  if (studio?.kind === 'workspace') {
    return { scope: 'workspace', tab: studio.tab, section: studio.section ?? null };
  }
  return studio?.kind === 'settings' ? studio.focus : null;
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({ workspaces: [HARBORLINE], currentWorkspaceId: HARBORLINE.id });
});

describe('a link to a setting lands on the page that holds its control', () => {
  it.each([
    {
      link: 'how a fix lands',
      open: pushStyleNote({ commitStyle: 'new' }).onOpen,
      row: 'commit-style',
    },
    { link: 'the defaults of a run', open: openRunDefaults, row: 'spend-limit' },
    { link: 'the models', open: () => openModelsSettings(), row: 'models-by-weight' },
    { link: 'storage', open: () => openStorage({}), row: 'suggest-cleanup' },
  ])('$link', ({ open, row }) => {
    open();

    expect(openedPage()).toEqual(pageOfRow(row));
  });

  it('opens the profile by voice on About you, in Settings', () => {
    openWorkspacePage({ section: 'profile' });

    expect(openedPage()).toEqual({ scope: 'app', section: 'about-you' });
  });

  it('names the page it opens', () => {
    expect(pushStyleNote({ commitStyle: 'fixup' }).linkLabel).toBe(NAMES.branches);
  });

  it('groups each setting of a copy under the page of its row', () => {
    const wrong = SETTING_ROWS.flatMap(({ key, field, page }) => {
      if (field === null || page.scope !== 'workspace') {
        return [];
      }
      const { tab, section } = workspaceAddressOf({ section: FIELD_PAGE[field] });
      return tab === page.tab && section === page.section ? [] : [key];
    });

    expect(wrong).toEqual([]);
  });

  it.each(
    SETTINGS_SECTIONS.filter(({ choice, scope }) => scope === 'workspace' && choice !== 'profile'),
  )('opens $choice by voice on its own page', ({ choice, section }) => {
    openWorkspacePage({ section });

    const { tab } = workspaceAddressOf({ section });
    expect(openedPage()).toMatchObject({ scope: 'workspace', tab });
    expect(tab === 'projects').toBe(choice === 'projects');
  });
});
