import { describe, expect, it, vi } from 'vitest';
import {
  settingsDirectory,
  type SettingsStatus,
} from './components/SettingsStudio/settingsDirectory';
import { SETTING_ROWS } from './settingRows';
import {
  CONNECTIONS_SETTING_KEY,
  SETTING_ROW_KEY_PREFIX,
  settingsPaletteEntries,
  type WorkspaceOpenParams,
} from './settingsPaletteEntries';

const QUIET_STATUS: SettingsStatus = {
  subtitles: {
    updatesText: undefined,
    updatesTone: undefined,
    storageText: undefined,
    storageTone: undefined,
  },
};

type EntriesParams = {
  readonly hasWorkspace?: boolean;
  readonly open?: (focus: { readonly scope: string; readonly section?: string }) => void;
  readonly openWorkspace?: (params: WorkspaceOpenParams) => void;
};

const entriesOf = ({
  hasWorkspace = true,
  open = vi.fn(),
  openWorkspace = vi.fn(),
}: EntriesParams = {}) =>
  settingsPaletteEntries({
    groups: settingsDirectory({ status: QUIET_STATUS }),
    hasWorkspace,
    open,
    openWorkspace,
  });

describe('settingsPaletteEntries', () => {
  it('lists every registry row tagged Setting with its page and band', () => {
    const open = vi.fn();
    const rows = entriesOf({ open }).filter((entry) =>
      entry.key.startsWith(SETTING_ROW_KEY_PREFIX),
    );

    expect(rows.map((entry) => entry.key.slice(SETTING_ROW_KEY_PREFIX.length))).toEqual(
      SETTING_ROWS.map((row) => row.key),
    );
    expect(rows.every((entry) => entry.tag === 'Setting' && entry.kind === 'setting')).toBe(true);
    const theme = rows.find((entry) => entry.label === 'Theme');
    expect(theme?.detail).toBe('Look and alerts · Look');
    theme?.run();
    expect(open).toHaveBeenCalledWith({ scope: 'app', section: 'general', row: 'theme' });
  });

  it('says that Sign replies is also for the drafts of Team', () => {
    expect(entriesOf().find((entry) => entry.label === 'Sign replies')?.detail).toBe(
      'Review replies · Also drafts in Team',
    );
  });

  it('keeps workspace rows out of the palette when no workspace is open', () => {
    const rows = entriesOf({ hasWorkspace: false }).filter((entry) =>
      entry.key.startsWith(SETTING_ROW_KEY_PREFIX),
    );

    expect(rows.map((entry) => entry.label)).toContain('Number on the Dock icon');
    expect(rows.map((entry) => entry.label)).not.toContain('Branch prefix');
  });

  it('lists no workspace page entry under Settings pages, only under the Workspace settings words', () => {
    const pages = entriesOf().filter(
      (entry) => entry.label.startsWith('Settings: ') || entry.label === 'Settings',
    );

    expect(pages.filter((entry) => entry.key.startsWith('setting:workspace:'))).toEqual([]);
    expect(pages.map((entry) => entry.label)).toEqual([
      'Settings: About you',
      'Settings: Look and alerts',
      'Settings: Editor, terminal, git',
      'Settings: Fido and meetings',
      'Settings: Keyboard shortcuts',
      'Settings: Storage',
      'Settings: Updates and backup',
      'Settings: iPhone',
    ]);
  });

  it('finds Models by its former name Defaults and opens the Models tab', () => {
    const openWorkspace = vi.fn();
    const entry = entriesOf({ openWorkspace }).find(
      (candidate) => candidate.key === 'setting:workspace:models',
    );

    expect(entry?.label).toBe('Workspace settings: Models');
    expect(entry?.secondary).toContain('Defaults');
    entry?.run();
    expect(openWorkspace).toHaveBeenCalledWith({ section: 'models' });
  });

  it('opens Review replies and still answers to Replies and commits', () => {
    const openWorkspace = vi.fn();
    const entry = entriesOf({ openWorkspace }).find(
      (candidate) => candidate.key === 'setting:workspace:review-replies',
    );

    expect(entry?.label).toBe('Workspace settings: Review replies');
    expect(entry?.secondary).toContain('Replies and commits');
    entry?.run();
    expect(openWorkspace).toHaveBeenCalledWith({ section: 'review-replies' });
  });

  it('opens Projects and still answers to Folders and Workspace projects', () => {
    const openWorkspace = vi.fn();
    const entry = entriesOf({ openWorkspace }).find(
      (candidate) => candidate.key === 'setting:workspace:projects',
    );

    expect(entry?.label).toBe('Workspace settings: Projects');
    expect(entry?.secondary).toEqual(expect.arrayContaining(['Folders', 'Workspace projects']));
    entry?.run();
    expect(openWorkspace).toHaveBeenCalledWith({ section: 'projects' });
  });

  it('answers Providers and Integrations with Go to Accounts, with or without a workspace', () => {
    for (const hasWorkspace of [true, false]) {
      const entries = entriesOf({ hasWorkspace });
      const connections = entries.find((candidate) => candidate.key === CONNECTIONS_SETTING_KEY);

      expect(connections?.label).toBe('Go to Accounts');
      expect(connections?.secondary).toEqual(
        expect.arrayContaining(['Providers', 'Integrations', 'Sign in', 'API key']),
      );
      expect(entries.filter((entry) => /^(Providers|Integrations):/.test(entry.label))).toEqual([]);
    }
  });

  it.each([
    {
      former: 'Security findings',
      label: 'Workspace settings: Initiative',
      section: 'initiative',
    },
    {
      former: 'security-findings',
      label: 'Workspace settings: Initiative',
      section: 'initiative',
    },
    { former: 'After merge', label: 'Workspace settings: Branches', section: 'branches' },
    { former: 'Saved steps', label: 'Workspace settings: Workflows', section: 'workflows' },
    { former: 'Lead and workflows', label: 'Workspace settings: Workflows', section: 'workflows' },
    { former: 'Permissions', label: 'Workspace settings: Initiative', section: 'initiative' },
    { former: 'Spending', label: 'Workspace settings: Limits', section: 'limits' },
    ...['Run defaults', 'Every run', 'Runs', 'Start as', 'Workflow rules'].map((former) => ({
      former,
      label: 'Workspace settings: Initiative',
      section: 'initiative',
    })),
  ])('opens $label when searching its old name $former', ({ former, label, section }) => {
    const openWorkspace = vi.fn();
    const entry = entriesOf({ openWorkspace }).find((candidate) => candidate.label === label);

    expect(entry?.secondary).toContain(former);
    entry?.run();
    expect(openWorkspace).toHaveBeenCalledWith({ section });
  });

  it.each([
    {
      former: 'Shortcuts',
      label: 'Settings: Keyboard shortcuts',
      target: { scope: 'app', section: 'shortcuts' },
    },
    {
      former: 'Pair device',
      label: 'Settings: iPhone',
      target: { scope: 'app', section: 'iphone' },
    },
    {
      former: 'Backup',
      label: 'Settings: Updates and backup',
      target: { scope: 'app', section: 'backup' },
    },
    {
      former: 'General',
      label: 'Settings: Look and alerts',
      target: { scope: 'app', section: 'general' },
    },
    ...['Profile', 'Your profile'].map((former) => ({
      former,
      label: 'Settings: About you',
      target: { scope: 'app', section: 'about-you' },
    })),
    {
      former: 'Voice and meetings',
      label: 'Settings: Fido and meetings',
      target: { scope: 'app', section: 'voice' },
    },
    ...['Advanced', 'Git'].map((former) => ({
      former,
      label: 'Settings: Editor, terminal, git',
      target: { scope: 'app', section: 'devtools' },
    })),
    {
      former: 'Search index',
      label: 'Settings: Storage',
      target: { scope: 'app', section: 'storage' },
    },
  ])('opens $label when searching its old name $former', ({ former, label, target }) => {
    const open = vi.fn();
    const entry = entriesOf({ open }).find((candidate) => candidate.label === label);

    expect(entry?.secondary).toContain(former);
    entry?.run();
    expect(open).toHaveBeenCalledWith(target);
  });

  it.each(['The Lead', 'Models in older plan runs', 'Look for new commits'])(
    'lists the row %s',
    (label) => {
      expect(entriesOf().map((entry) => entry.label)).toContain(label);
    },
  );

  it('sends the older plan run row and the model rows to the Models tab', () => {
    const openWorkspace = vi.fn<(params: WorkspaceOpenParams) => void>();
    const entries = entriesOf({ openWorkspace });
    for (const label of ['Models in older plan runs', 'The Lead', 'Models by weight']) {
      entries.find((entry) => entry.label === label)?.run();
    }

    expect(openWorkspace.mock.calls.map(([params]) => params)).toEqual([
      { section: 'models', row: 'models-in-workflows' },
      { section: 'models', row: 'lead-model' },
      { section: 'models', row: 'models-by-weight' },
    ]);
  });

  it('opens the Level row on Rules, Initiative, and the spend limit on Limits', () => {
    const openWorkspace = vi.fn<(params: WorkspaceOpenParams) => void>();
    const entries = entriesOf({ openWorkspace });
    for (const key of ['stops-for-ok', 'spend-limit']) {
      entries.find((entry) => entry.key === `${SETTING_ROW_KEY_PREFIX}${key}`)?.run();
    }

    expect(openWorkspace.mock.calls.map(([params]) => params)).toEqual([
      { section: 'initiative', row: 'stops-for-ok' },
      { section: 'limits', row: 'spend-limit' },
    ]);
  });

  it('opens Models on the Order row, which still answers to its old names', () => {
    const openWorkspace = vi.fn<(params: WorkspaceOpenParams) => void>();
    const entry = entriesOf({ openWorkspace }).find((candidate) => candidate.label === 'Order');
    entry?.run();

    expect(entry?.secondary).toEqual(
      expect.arrayContaining(['Provider priority', 'Skip a provider near its limit']),
    );
    expect(openWorkspace.mock.calls.map(([params]) => params.section)).toEqual(['models']);
  });

  it('places Look for new commits, the last workspace and Rebuild the index on their pages', () => {
    const placeOf = (label: string) => entriesOf().find((entry) => entry.label === label)?.detail;

    expect(placeOf('Look for new commits')).toBe('Editor, terminal, git · Git');
    expect(placeOf('Go back to the last workspace')).toBe('Look and alerts · When the app opens');
    expect(placeOf('Rebuild the index')).toBe('Storage · Search');
    expect(placeOf('Order')).toBe('Models · Order');
    expect(placeOf('Name of a new branch')).toBe('Branches');
  });

  it('offers no row of a workspace while none is open', () => {
    const offered = entriesOf({ hasWorkspace: false }).map((entry) => entry.key);
    const owned = ['your-job', 'about-work', 'explain-more', 'reply-length', 'preferred-language'];

    expect(offered).toContain(`${SETTING_ROW_KEY_PREFIX}profile-name`);
    expect(owned.filter((key) => offered.includes(`${SETTING_ROW_KEY_PREFIX}${key}`))).toEqual([]);
  });
});
