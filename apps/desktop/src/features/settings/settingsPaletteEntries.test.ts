import { describe, expect, it, vi } from 'vitest';
import type { SettingsGroup } from './components/SettingsStudio/settingsDirectory';
import { REVIEW_REPLIES_SECTION_ID } from '../resolve/replySettingsCopy';
import { workspacePageEntry } from './components/SettingsStudio/workspacePages';
import {
  settingsDirectory,
  type SettingsStatus,
} from './components/SettingsStudio/settingsDirectory';
import { SETTING_ROWS } from './settingRows';
import {
  CONNECTIONS_SETTING_KEY,
  SETTING_ROW_KEY_PREFIX,
  settingsPaletteEntries,
} from './settingsPaletteEntries';

const QUIET_STATUS: SettingsStatus = {
  subtitles: {
    updatesText: undefined,
    updatesTone: undefined,
    storageText: undefined,
    storageTone: undefined,
    securityFindingsText: undefined,
    securityFindingsTone: undefined,
    workspaceText: undefined,
    workspaceTone: undefined,
  },
};

describe('settingsPaletteEntries', () => {
  it('lists every registry row tagged Setting with its page and band', () => {
    const open = vi.fn();
    const rows = settingsPaletteEntries({
      groups: settingsDirectory({ status: QUIET_STATUS, workspaceName: 'Harborline' }),
      open,
    }).filter((entry) => entry.key.startsWith(SETTING_ROW_KEY_PREFIX));

    expect(rows.map((entry) => entry.key.slice(SETTING_ROW_KEY_PREFIX.length))).toEqual(
      SETTING_ROWS.map((row) => row.key),
    );
    expect(rows.every((entry) => entry.tag === 'Setting' && entry.kind === 'setting')).toBe(true);
    const theme = rows.find((entry) => entry.label === 'Theme');
    expect(theme?.detail).toBe('Look and alerts · Appearance');
    theme?.run();
    expect(open).toHaveBeenCalledWith({ scope: 'app', section: 'general', row: 'theme' });
  });

  it('keeps workspace rows out of the palette when no workspace is open', () => {
    const rows = settingsPaletteEntries({
      groups: settingsDirectory({ status: QUIET_STATUS, workspaceName: null }),
      open: vi.fn(),
    }).filter((entry) => entry.key.startsWith(SETTING_ROW_KEY_PREFIX));

    expect(rows.map((entry) => entry.label)).toContain('Dock badge');
    expect(rows.map((entry) => entry.label)).not.toContain('Branch prefix');
  });

  it('finds the Models page under This workspace when searching its former name Defaults', () => {
    const open = vi.fn();
    const entry = settingsPaletteEntries({
      groups: settingsDirectory({ status: QUIET_STATUS, workspaceName: 'Harborline' }),
      open,
    }).find((candidate) => candidate.key === 'setting:workspace:models');
    expect(entry?.label).toBe('Workspace settings: Models');
    expect(entry?.secondary).toContain('Defaults');
    entry?.run();
    expect(open).toHaveBeenCalledWith({ scope: 'workspace', section: 'models' });
  });

  it('answers a row by its help text and its band, as the dropped settings search did', () => {
    const entry = settingsPaletteEntries({
      groups: settingsDirectory({ status: QUIET_STATUS, workspaceName: 'Harborline' }),
      open: vi.fn(),
    }).find((candidate) => candidate.key === `${SETTING_ROW_KEY_PREFIX}terminal-plain-renderer`);

    expect(entry?.label).toBe('Simple drawing');
    expect(entry?.secondary).toEqual([
      'Plain renderer',
      'Try it if the terminal looks broken.',
      'Built-in terminal',
    ]);
  });

  it.each([{ workspaceName: 'Harborline' }, { workspaceName: null }])(
    'answers Providers and Integrations with Go to Accounts ($workspaceName)',
    ({ workspaceName }) => {
      const entries = settingsPaletteEntries({
        groups: settingsDirectory({ status: QUIET_STATUS, workspaceName }),
        open: vi.fn(),
      });
      const connections = entries.find((candidate) => candidate.key === CONNECTIONS_SETTING_KEY);

      expect(connections?.label).toBe('Go to Accounts');
      expect(connections?.secondary).toEqual(['Providers', 'Integrations']);
      expect(entries.filter((entry) => /^(Providers|Integrations):/.test(entry.label))).toEqual([]);
    },
  );

  it('opens the replies page under its new name and still answers to Review replies', () => {
    const open = vi.fn();
    const page = workspacePageEntry({ page: REVIEW_REPLIES_SECTION_ID });
    const workspaceGroup: SettingsGroup = {
      scope: 'workspace',
      label: 'Workspace',
      concept: 'workspace',
      place: 'Workspace',
      attention: undefined,
      tone: undefined,
      needsWorkspace: true,
      pages: [
        {
          key: `workspace:${page.id}`,
          label: page.label,
          attention: null,
          target: { scope: 'workspace', section: page.id },
        },
      ],
    };
    const entry = settingsPaletteEntries({ groups: [workspaceGroup], open }).find(
      (candidate) => candidate.key === `setting:workspace:${page.id}`,
    );

    expect(entry?.label).toBe('Workspace settings: Replies and commits');
    expect(entry?.secondary).toContain('Review replies');
    entry?.run();
    expect(open).toHaveBeenCalledWith({ scope: 'workspace', section: 'review-replies' });
  });

  it('opens the folders page under its new name and still answers to Projects', () => {
    const open = vi.fn();
    const page = workspacePageEntry({ page: 'projects' });
    const workspaceGroup: SettingsGroup = {
      scope: 'workspace',
      label: 'Workspace',
      concept: 'workspace',
      place: 'Workspace',
      attention: undefined,
      tone: undefined,
      needsWorkspace: true,
      pages: [
        {
          key: `workspace:${page.id}`,
          label: page.label,
          attention: null,
          target: { scope: 'workspace', section: page.id },
        },
      ],
    };
    const entry = settingsPaletteEntries({ groups: [workspaceGroup], open }).find(
      (candidate) => candidate.key === `setting:workspace:${page.id}`,
    );

    expect(entry?.label).toBe('Workspace settings: Projects');
    expect(entry?.secondary).toEqual(expect.arrayContaining(['Folders', 'Workspace projects']));
    entry?.run();
    expect(open).toHaveBeenCalledWith({ scope: 'workspace', section: 'projects' });
  });

  it.each([
    {
      former: 'Shortcuts',
      label: 'Settings: Keyboard shortcuts',
      target: { scope: 'app', section: 'shortcuts' },
    },
    {
      former: 'Security findings',
      label: 'Workspace settings: Permissions',
      target: { scope: 'workspace', section: 'permissions' },
    },
    {
      former: 'Pair device',
      label: 'Settings: iPhone',
      target: { scope: 'app', section: 'iphone' },
    },
    {
      former: 'Backup',
      label: 'Settings: Backup and reset',
      target: { scope: 'app', section: 'backup' },
    },
    {
      former: 'After merge',
      label: 'Workspace settings: Branches',
      target: { scope: 'workspace', section: 'branches' },
    },
    ...['Runs', 'Start as', 'Rules', 'Workflow rules', 'Every run'].map((former) => ({
      former,
      label: 'Workspace settings: Lead and workflows',
      target: { scope: 'workspace', section: 'workflows' },
    })),
    {
      former: 'General',
      label: 'Settings: Look and alerts',
      target: { scope: 'app', section: 'general' },
    },
    ...['Advanced', 'Git'].map((former) => ({
      former,
      label: 'Settings: Editor, terminal, git',
      target: { scope: 'app', section: 'devtools' },
    })),
    {
      former: 'Search index',
      label: 'Settings: Storage and search',
      target: { scope: 'app', section: 'storage' },
    },
  ])('opens $label when searching its old name $former', ({ former, label, target }) => {
    const open = vi.fn();
    const entry = settingsPaletteEntries({
      groups: settingsDirectory({ status: QUIET_STATUS, workspaceName: 'Harborline' }),
      open,
    }).find((candidate) => candidate.label === label);

    expect(entry?.secondary).toContain(former);
    entry?.run();
    expect(open).toHaveBeenCalledWith(target);
  });

  const entriesOf = () =>
    settingsPaletteEntries({
      groups: settingsDirectory({ status: QUIET_STATUS, workspaceName: 'Harborline' }),
      open: vi.fn(),
    });

  it.each(['Run defaults', 'Start as', 'Runs'])(
    'answers %s with the Lead and workflows page',
    (query) => {
      const entry = entriesOf().find(
        (candidate) => candidate.label === 'Workspace settings: Lead and workflows',
      );

      expect(entry?.secondary).toContain(query);
    },
  );

  it.each(['Lead model', 'Models in older plan runs', 'Look for new commits'])(
    'lists the row %s',
    (label) => {
      expect(entriesOf().map((entry) => entry.label)).toContain(label);
    },
  );

  it('sends the older plan run row to the run defaults door and the model rows to Models', () => {
    const open = vi.fn<(focus: { readonly section?: string }) => void>();
    const entries = settingsPaletteEntries({
      groups: settingsDirectory({ status: QUIET_STATUS, workspaceName: 'Harborline' }),
      open,
    });
    for (const label of ['Models in older plan runs', 'Lead model', 'Models by weight']) {
      entries.find((entry) => entry.label === label)?.run();
    }

    expect(open.mock.calls.map(([focus]) => focus.section)).toEqual([
      'general',
      'models',
      'models',
    ]);
  });

  it('opens Models on the Provider order row, which still answers to its old names', () => {
    const open = vi.fn<(focus: { readonly section?: string }) => void>();
    const entry = settingsPaletteEntries({
      groups: settingsDirectory({ status: QUIET_STATUS, workspaceName: 'Harborline' }),
      open,
    }).find((candidate) => candidate.label === 'Provider order');
    entry?.run();

    expect(entry?.secondary).toEqual(
      expect.arrayContaining(['Provider priority', 'Skip a provider near its limit']),
    );
    expect(open.mock.calls.map(([focus]) => focus.section)).toEqual(['models']);
  });

  it('places Look for new commits, Command status and Rebuild the index on their pages', () => {
    const placeOf = (label: string) => entriesOf().find((entry) => entry.label === label)?.detail;

    expect(placeOf('Look for new commits')).toBe('Editor, terminal, git · Git');
    expect(placeOf('Command status')).toBe('Editor, terminal, git · Built-in terminal');
    expect(placeOf('Rebuild the index')).toBe('Storage and search · Search');
  });
});
