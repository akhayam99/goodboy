import { expect } from 'vitest';
import { screen, within } from '@testing-library/react';
import { APP_SECTIONS } from '../../../features/settings/pages/appSections';
import {
  type Row,
  both,
  branchTab,
  click,
  clickBackArrow,
  clickButton,
  openWorktreeMenu,
  heading,
  lens,
  openBranchFiles,
  paletteToConnections,
  settingsPage,
  workspacePage,
  sessionLevel,
  studio,
  useAppStore,
  visible,
  terminalDocked,
} from './harness';

const openSettingsRail = async (label: RegExp): Promise<void> => {
  await clickButton('Settings');
  const rail = await screen.findByRole('navigation', { name: 'Settings scopes' });
  await click(within(rail).getAllByRole('button', { name: label })[0] ?? rail);
};

export const SETTINGS_AND_MOUNT_ROWS: ReadonlyArray<Row> = [
  {
    name: 'settings opens on a page with the rail beside it',
    covers: ['openSettings', 'scope:home'],
    open: async () => {
      await clickButton('Settings');
    },
    lands: both(
      () => visible('navigation', 'Settings scopes'),
      () => heading('Appearance'),
    ),
  },
  ...APP_SECTIONS.filter((section) => section.id !== 'iphone').map((section): Row => ({
    name: `settings rail: ${section.label}`,
    covers: ['openSettings', 'scope:app', `settings:${section.id}`],
    open: () => openSettingsRail(new RegExp(`^${section.label}`)),
    lands: () => heading(section.id === 'general' ? 'Appearance' : section.label),
  })),
  {
    name: 'settings rail: backup export',
    covers: ['openSettings', 'settings:backup'],
    open: () => openSettingsRail(/^Backup/),
    lands: both(
      () => heading('Export'),
      () => heading('Import'),
    ),
  },
  {
    name: 'settings rail: storage worktrees',
    covers: ['openSettings', 'settings:storage'],
    open: () => openSettingsRail(/^Storage/),
    lands: () => visible('region', 'Worktrees'),
  },
  {
    name: 'settings: an old workspace link lands on the Workspace page, Rules, Permissions',
    covers: ['navigate', 'scope:workspace'],
    open: async () => {
      useAppStore.getState().navigate({
        studio: { kind: 'settings', focus: { scope: 'workspace', section: 'permissions' } },
      });
    },
    lands: async () => {
      await workspacePage();
      expect(useAppStore.getState().appStudio).toEqual({
        kind: 'workspace',
        tab: 'rules',
        section: 'permissions',
      });
    },
  },
  {
    name: 'settings rail: holds only This Mac, no workspace pages',
    covers: ['openSettings', 'scope:home'],
    open: async () => {
      await clickButton('Settings');
      const rail = await screen.findByRole('navigation', { name: 'Settings scopes' });
      expect(within(rail).getAllByRole('list')).toHaveLength(1);
      expect(within(rail).queryByRole('button', { name: /^Projects/ })).toBeNull();
      expect(within(rail).queryByRole('button', { name: /^Models/ })).toBeNull();
    },
    lands: () => settingsPage(),
  },
  {
    name: 'settings: no Accounts row in the rail, the palette opens Accounts',
    covers: ['openSettings', 'studio:connections'],
    door: 'visible',
    open: async () => {
      await clickButton('Settings');
      const rail = await screen.findByRole('navigation', { name: 'Settings scopes' });
      expect(within(rail).queryByRole('button', { name: /Accounts/ })).toBeNull();
      await paletteToConnections();
    },
    lands: both(
      () => studio('Accounts'),
      () => heading('Accounts'),
    ),
  },
  {
    name: 'mount row menu: terminal',
    covers: ['openMountTerminal'],
    open: async () => {
      await openWorktreeMenu();
      await click(await screen.findByRole('menuitem', { name: /^Open$/ }));
      await click(await screen.findByRole('menuitem', { name: /^Terminal/ }));
    },
    lands: async () => {
      await terminalDocked();
      expect(useAppStore.getState().drawer?.kind).toBe('terminal');
    },
  },
  {
    name: 'linked issue chip',
    covers: ['openExternalTaskLens'],
    seed: 'issue',
    open: async () => {
      await sessionLevel();
      await clickButton(/^Open HBL-377$/);
    },
    lands: async () => expect((await screen.findAllByText(/HBL-377/)).length).toBeGreaterThan(0),
  },
  {
    name: 'back arrow returns to the Context tab the branch was opened from',
    covers: ['back'],
    open: async () => {
      await openBranchFiles();
      await clickBackArrow();
    },
    lands: lens('context'),
  },
  {
    name: 'forward arrow returns to the diff',
    covers: ['back', 'forward'],
    open: async () => {
      await openBranchFiles();
      await clickBackArrow();
      await clickButton(/^Forward/);
    },
    lands: branchTab('files'),
  },
];
