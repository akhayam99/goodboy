// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { appSectionOf } from '../../pages/appSections';
import { settingsDirectory, settingsPageKey, type SettingsStatus } from './settingsDirectory';

const MAX_ROW_CHARACTERS = 24;

const QUIET_STATUS: SettingsStatus = {
  subtitles: {
    updatesText: undefined,
    updatesTone: undefined,
    storageText: undefined,
    storageTone: undefined,
  },
};

const LOUD_STATUS: SettingsStatus = {
  subtitles: {
    updatesText: 'Update available',
    updatesTone: 'info',
    storageText: '12 GB can go',
    storageTone: 'warning',
  },
};

const pagesOf = (status: SettingsStatus) =>
  settingsDirectory({ status }).flatMap((group) => group.pages);

describe('settings rail rows', () => {
  it('lists only the This Mac pages', () => {
    const groups = settingsDirectory({ status: QUIET_STATUS });

    expect(groups.map((group) => group.scope)).toEqual(['app']);
    expect(groups.map((group) => group.label)).toEqual(['This Mac']);
  });

  it('says nothing on a row when nothing needs attention', () => {
    expect(pagesOf(QUIET_STATUS).filter((page) => page.attention !== null)).toEqual([]);
  });

  it('keeps every attention text within 24 characters and without a period', () => {
    const texts = pagesOf(LOUD_STATUS).flatMap((page) =>
      page.attention === null ? [] : [page.attention.text],
    );

    expect(texts).toHaveLength(2);
    expect(texts.filter((text) => text.length > MAX_ROW_CHARACTERS)).toEqual([]);
    expect(texts.filter((text) => text.endsWith('.'))).toEqual([]);
  });

  it('lists the This Mac pages by what you came to change, with nothing about the workspace', () => {
    expect(pagesOf(QUIET_STATUS).map((page) => page.label)).toEqual([
      'About you',
      'Look',
      'Alerts',
      'Editor, terminal, git',
      'Fido and meetings',
      'Keyboard shortcuts',
      'Storage',
      'Updates and backup',
      'iPhone',
    ]);
    expect(pagesOf(QUIET_STATUS).filter((page) => page.key.startsWith('workspace:'))).toEqual([]);
  });

  it('gives the This Mac pages their old names as search aliases', () => {
    const aliasesOf = (key: string) =>
      pagesOf(QUIET_STATUS).find((page) => page.key === key)?.searchAliases;

    expect(aliasesOf('app:general')).toEqual(['General', 'Look and alerts']);
    expect(aliasesOf('app:devtools')).toEqual(['Advanced', 'Git']);
    expect(aliasesOf('app:storage')).toEqual(['Search index', 'Storage and search']);
  });

  it('hides iPhone from the rail until a phone is paired, and keeps it for search', () => {
    const iphoneOf = ({ isIphonePaired }: { readonly isIphonePaired: boolean }) =>
      settingsDirectory({ status: QUIET_STATUS, isIphonePaired })
        .flatMap((group) => group.pages)
        .find((page) => page.key === 'app:iphone');

    expect(iphoneOf({ isIphonePaired: false })?.isHidden).toBe(true);
    expect(iphoneOf({ isIphonePaired: true })?.isHidden).toBe(false);
    expect(
      pagesOf(QUIET_STATUS)
        .filter((page) => page.isHidden === true)
        .map((page) => page.key),
    ).toEqual(['app:iphone']);
  });

  it.each([
    { section: undefined, page: 'general' },
    { section: 'general', page: 'general' },
    { section: 'about-you', page: 'about-you' },
    { section: 'profile', page: 'about-you' },
    { section: 'alerts', page: 'alerts' },
    { section: 'updates', page: 'backup' },
    { section: 'shortcuts', page: 'shortcuts' },
    { section: 'devtools', page: 'devtools' },
    { section: 'advanced', page: 'devtools' },
    { section: 'storage', page: 'storage' },
    { section: 'backup', page: 'backup' },
    { section: 'iphone', page: 'iphone' },
    { section: 'help', page: 'general' },
  ])('opens the This Mac section $section on $page', ({ section, page }) => {
    expect(appSectionOf({ section })).toBe(page);
  });

  it('keys an old updates link on Updates and backup', () => {
    expect(settingsPageKey({ section: 'updates' })).toBe('app:backup');
    expect(settingsPageKey({ section: 'iphone' })).toBe('app:iphone');
  });

  it('puts the update dot on Updates and backup and storage on Storage', () => {
    const pages = pagesOf(LOUD_STATUS);
    const attentionOf = (key: string) => pages.find((page) => page.key === key)?.attention;

    expect(attentionOf('app:backup')).toEqual({ text: 'Update available', tone: 'info' });
    expect(attentionOf('app:devtools')).toBeNull();
    expect(attentionOf('app:storage')).toEqual({ text: '12 GB can go', tone: 'warning' });
  });

  it('keeps the storage warning on Storage', () => {
    const status: SettingsStatus = {
      subtitles: {
        ...QUIET_STATUS.subtitles,
        storageText: 'Low on disk',
        storageTone: 'warning',
      },
    };
    expect(pagesOf(status).find((page) => page.key === 'app:storage')?.attention).toEqual({
      text: 'Low on disk',
      tone: 'warning',
    });
  });
});
