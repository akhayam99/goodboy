// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { SettingsFocus } from '../../settingsFocus';
import {
  CONNECTIONS_SETTING_KEY,
  SETTING_ROW_KEY_PREFIX,
  settingsPaletteEntries,
  type WorkspaceOpenParams,
} from '../../settingsPaletteEntries';
import { resolveSettingsFocus } from './resolveSettingsFocus';
import {
  settingsDirectory,
  settingsPageKey,
  type SettingsGroup,
  type SettingsStatus,
} from './settingsDirectory';

const STATUS: SettingsStatus = {
  subtitles: {
    updatesText: undefined,
    updatesTone: undefined,
    storageText: undefined,
    storageTone: undefined,
  },
};

const GROUPS = settingsDirectory({ status: STATUS });

const GENERAL: SettingsFocus = { scope: 'app', section: 'general' };
const HOME: SettingsFocus = { scope: 'home' };

type SavedParams = {
  readonly value: object;
};

const savedBefore037 = ({ value }: SavedParams): SettingsFocus => {
  const saved: SettingsFocus = JSON.parse(JSON.stringify(value));
  return saved;
};

const resolve = ({
  last,
  groups = GROUPS,
}: {
  readonly last: SettingsFocus | null;
  readonly groups?: ReadonlyArray<SettingsGroup>;
}) => resolveSettingsFocus({ focus: HOME, last, groups });

describe('resolveSettingsFocus', () => {
  it('lands on General the first time, with nothing remembered', () => {
    expect(resolve({ last: null })).toEqual(GENERAL);
  });

  it('opens on the last visited page', () => {
    expect(resolve({ last: { scope: 'app', section: 'backup' } })).toEqual({
      scope: 'app',
      section: 'backup',
    });
  });

  it('reopens a saved Updates page on Updates and backup, and a saved iPhone page on iPhone', () => {
    expect(resolve({ last: { scope: 'app', section: 'updates' } })).toEqual({
      scope: 'app',
      section: 'backup',
    });
    expect(resolve({ last: { scope: 'app', section: 'iphone' } })).toEqual({
      scope: 'app',
      section: 'iphone',
    });
  });

  it('keeps an explicit Updates link so the page can scroll to its band', () => {
    const focus: SettingsFocus = { scope: 'app', section: 'updates' };

    expect(resolveSettingsFocus({ focus, last: null, groups: GROUPS })).toEqual(focus);
  });

  it('lands on General when the last page was a workspace page, which moved out of Settings', () => {
    expect(resolve({ last: { scope: 'workspace', section: 'projects' } })).toEqual(GENERAL);
    expect(resolve({ last: { scope: 'workspace', section: 'models' } })).toEqual(GENERAL);
  });

  it('lands a saved provider or integration page on General, now that both live in Connections', () => {
    expect(
      resolve({ last: savedBefore037({ value: { scope: 'providers', provider: 'anthropic' } }) }),
    ).toEqual(GENERAL);
    expect(resolve({ last: savedBefore037({ value: { scope: 'tools', tool: 'slack' } }) })).toEqual(
      GENERAL,
    );
    expect(resolve({ last: savedBefore037({ value: { scope: 'tools' } }) })).toEqual(GENERAL);
  });

  it('hands a saved Models link to the workspace address, which the Workspace page resolves', () => {
    expect(resolve({ last: savedBefore037({ value: { scope: 'providers' } }) })).toEqual(GENERAL);
    expect(
      resolveSettingsFocus({
        focus: savedBefore037({ value: { scope: 'providers', section: 'summarizer' } }),
        last: null,
        groups: GROUPS,
      }),
    ).toEqual({ scope: 'workspace', section: 'summarizer' });
  });

  it('leaves a concrete focus alone', () => {
    const focus: SettingsFocus = { scope: 'app', section: 'storage' };

    expect(
      resolveSettingsFocus({ focus, last: { scope: 'app', section: 'backup' }, groups: [] }),
    ).toBe(focus);
  });
});

describe('command palette settings entries', () => {
  it('has one entry per rail page and each one lands on its own row', () => {
    const opened: SettingsFocus[] = [];
    const entries = settingsPaletteEntries({
      groups: GROUPS,
      hasWorkspace: false,
      open: (focus) => opened.push(focus),
      openWorkspace: () => undefined,
    });
    const pages = GROUPS.flatMap((group) => group.pages);

    const pageEntries = entries.filter(
      (entry) =>
        !entry.key.startsWith(SETTING_ROW_KEY_PREFIX) && entry.key !== CONNECTIONS_SETTING_KEY,
    );

    expect(pageEntries.map((entry) => entry.key)).toEqual(
      pages.map((page) => `setting:${page.key}`),
    );

    pageEntries.forEach((entry) => entry.run());

    expect(opened.map((focus) => settingsPageKey({ section: focus.section }))).toEqual(
      pages.map((page) => page.key),
    );
  });

  it('opens the all-pages copy and restore flows on the Workspace page', () => {
    const opened: WorkspaceOpenParams[] = [];
    const entries = settingsPaletteEntries({
      groups: GROUPS,
      hasWorkspace: true,
      open: () => undefined,
      openWorkspace: (params) => opened.push(params),
    });
    const flows = entries.filter((entry) => entry.key.startsWith('setting:workspace:flow:'));

    expect(flows.map((entry) => entry.label)).toEqual([
      'Copy settings from another workspace',
      'Restore workspace defaults',
    ]);

    flows.forEach((entry) => entry.run());

    expect(opened).toEqual([
      { section: 'initiative', flow: 'copy' },
      { section: 'initiative', flow: 'restore' },
    ]);
  });

  it('drops the workspace entries when there is no workspace', () => {
    const entries = settingsPaletteEntries({
      groups: GROUPS,
      hasWorkspace: false,
      open: () => undefined,
      openWorkspace: () => undefined,
    });

    expect(entries.filter((entry) => entry.key.startsWith('setting:workspace:'))).toEqual([]);
  });

  it.each([
    {
      from: { scope: 'app', section: 'branches' },
      to: { scope: 'workspace', section: 'branches' },
    },
    {
      from: { scope: 'app', section: 'security-findings' },
      to: { scope: 'workspace', section: 'security-findings' },
    },
    { from: { scope: 'app', section: 'shortcuts' }, to: { scope: 'app', section: 'shortcuts' } },
  ] satisfies ReadonlyArray<{ from: SettingsFocus; to: SettingsFocus }>)(
    'moves the old $from.scope $from.section link to its page',
    ({ from, to }) => {
      expect(resolveSettingsFocus({ focus: from, last: null, groups: GROUPS })).toEqual(to);
    },
  );
});
