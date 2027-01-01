// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { TASKS } from '@goodboy/core/settings';
import { SETTING_ROWS } from '../settings/settingRows';
import { PLAN_PAGES } from '../settings/workspaceSettings/planPages';
import { RULES_SECTIONS } from './rulesSection';
import { WORKSPACE_ADDRESS_OF_SECTION, workspaceAddressOf } from './workspaceAddressOf';
import { workspaceStudioOf } from './workspaceStudioOf';
import { WORKSPACE_TABS } from './workspaceTab';

const RULES_SECTION_IDS: ReadonlyArray<string> = RULES_SECTIONS.map(({ id }) => id);

const TAB_IDS: ReadonlyArray<string> = WORKSPACE_TABS.map((tab) => tab.value);

const OLD_SECTION_IDS: ReadonlyArray<string> = [
  'projects',
  'profile',
  'general',
  'models',
  'workflows',
  'permissions',
  'branches',
  'review-replies',
  'track-with-git',
  'dev-project',
  'folder-options',
  'after-merge',
  'security-findings',
  'workflow_orchestrator',
  'summarizer',
];

type AddressParams = {
  readonly section: string;
};

const isRealAddress = ({ section }: AddressParams): boolean => {
  const address = workspaceAddressOf({ section });
  if (!TAB_IDS.includes(address.tab)) {
    return false;
  }
  if (address.tab !== 'rules') {
    return true;
  }
  return address.section !== null && RULES_SECTION_IDS.includes(address.section);
};

describe('workspaceAddressOf', () => {
  it('opens a real tab, and a real Rules section on the Rules tab, for every old section id', () => {
    expect(OLD_SECTION_IDS.filter((section) => !isRealAddress({ section }))).toEqual([]);
  });

  it('has a target for every old section id, so an alias added without one fails here', () => {
    const known = OLD_SECTION_IDS.filter(
      (section) =>
        WORKSPACE_ADDRESS_OF_SECTION.has(section) || TASKS.some((task) => task.id === section),
    );

    expect(known).toEqual(OLD_SECTION_IDS);
  });

  it('opens a real section for every key the mapper knows', () => {
    const keys = [...WORKSPACE_ADDRESS_OF_SECTION.keys()];

    expect(keys.length).toBeGreaterThan(OLD_SECTION_IDS.length - 1);
    expect(keys.filter((section) => !isRealAddress({ section }))).toEqual([]);
  });

  it('opens a real section for every plan page and every Rules section id', () => {
    expect(
      [...PLAN_PAGES, ...RULES_SECTION_IDS].filter((section) => !isRealAddress({ section })),
    ).toEqual([]);
  });

  it('opens the Models tab for Models and every task model id', () => {
    for (const section of ['models', ...TASKS.map((task) => task.id)]) {
      expect(workspaceAddressOf({ section }).tab).toBe('models');
    }
  });

  it('opens a real section for every settings row that lives in a workspace page', () => {
    const rows = SETTING_ROWS.filter((row) => row.page.scope === 'workspace');

    expect(rows.length).toBeGreaterThan(20);
    for (const row of rows) {
      if (row.page.scope !== 'workspace') {
        continue;
      }
      expect(TAB_IDS).toContain(row.page.tab);
      if (row.page.tab === 'rules') {
        expect(RULES_SECTION_IDS).toContain(row.page.section);
      }
    }
  });

  it.each([
    { key: 'default-permission-mode', section: 'initiative' },
    { key: 'spend-limit', section: 'limits' },
    { key: 'commit-style', section: 'branches' },
  ])('sends the $key row to the $section section of the Rules tab', ({ key, section }) => {
    const row = SETTING_ROWS.find((entry) => entry.key === key);

    expect(row?.page).toEqual({ scope: 'workspace', tab: 'rules', section });
    expect(workspaceAddressOf({ section })).toEqual({ tab: 'rules', section });
  });

  it('sends workflows to the Workflows tab', () => {
    expect(workspaceAddressOf({ section: 'workflows' })).toEqual({
      tab: 'workflows',
      section: null,
    });
  });

  it.each([
    { section: 'projects', tab: 'projects', place: null },
    { section: 'track-with-git', tab: 'projects', place: 'track-with-git' },
    { section: 'folder-options', tab: 'projects', place: 'folder-options' },
    { section: 'models', tab: 'models', place: null },
    { section: 'general', tab: 'rules', place: 'initiative' },
    { section: 'permissions', tab: 'rules', place: 'initiative' },
    { section: 'security-findings', tab: 'rules', place: 'initiative' },
    { section: 'trust', tab: 'rules', place: 'initiative' },
    { section: 'spending', tab: 'rules', place: 'limits' },
    { section: 'guidance', tab: 'rules', place: 'instructions' },
    { section: 'replies-and-commits', tab: 'rules', place: 'review-replies' },
    { section: 'branches', tab: 'rules', place: 'branches' },
    { section: 'after-merge', tab: 'rules', place: 'branches' },
    { section: 'review-replies', tab: 'rules', place: 'review-replies' },
  ])('sends $section to the $tab tab at $place', ({ section, tab, place }) => {
    expect(workspaceAddressOf({ section })).toMatchObject({ tab, section: place });
  });

  it.each([
    { section: 'permissions', row: 'permission-rules' },
    { section: 'trust', row: 'trusted-repositories' },
    { section: 'security-findings', row: 'secrets-in-scripts' },
    { section: 'branches', row: undefined },
  ])('lights the row an old $section link asked for', ({ section, row }) => {
    expect(workspaceStudioOf({ section })).toMatchObject({ kind: 'workspace', tab: 'rules' });
    expect(workspaceAddressOf({ section }).row).toBe(row);
  });

  it('follows a row that moved out of the section an old link names', () => {
    expect(workspaceStudioOf({ section: 'general', row: 'spend-limit' })).toEqual({
      kind: 'workspace',
      tab: 'rules',
      section: 'limits',
      row: 'spend-limit',
    });
    expect(workspaceStudioOf({ section: 'general', row: 'stops-for-ok' })).toMatchObject({
      section: 'initiative',
    });
  });

  it.each(['about-you', 'profile'])(
    'opens %s in Settings, with the row it asked for',
    (section) => {
      expect(workspaceStudioOf({ section, row: 'your-job' })).toEqual({
        kind: 'settings',
        focus: { scope: 'app', section: 'about-you', row: 'your-job' },
      });
    },
  );

  it('falls back to Projects for no section and for one it does not know', () => {
    expect(workspaceAddressOf({ section: null })).toEqual({ tab: 'projects', section: null });
    expect(workspaceAddressOf({ section: 'nope' })).toEqual({ tab: 'projects', section: null });
  });
});
