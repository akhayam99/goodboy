// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import {
  RULES_SECTIONS,
  rulesSectionEntryOf,
  type RulesSection,
} from '../../../../features/workspace/rulesSection';
import { PERMISSION_RULES_LABEL } from '../../../../features/permissions/permissionRulesLabel';
import { LEVEL_SETTING_COPY } from '../../../../features/workflows/levelSettingCopy';
import { pickFromListbox } from '../../../../test/pickFromListbox';
import { DEFAULT_MODE_COPY } from '../../../../shared/copy/defaultModeCopy';
import { NAMES } from '../../../../shared/utils/names';
import { WorkspacePageScene } from '../../MockScene/scenes/surfaces/workspace-page/WorkspacePageScene';

const WAIT = { timeout: 15_000 };

const BANDS_OF: Readonly<Record<RulesSection, ReadonlyArray<string>>> = {
  instructions: ['Instructions'],
  initiative: [
    LEVEL_SETTING_COPY.band,
    'Pull requests',
    PERMISSION_RULES_LABEL,
    'Trusted repositories',
    'Recent decisions',
    'What each agent account can hold to',
    'Secrets in saved scripts',
  ],
  limits: [NAMES.spendCaps],
  branches: ['Branches'],
  'review-replies': ['Review replies'],
};

const SECTIONS: ReadonlyArray<RulesSection> = RULES_SECTIONS.map(({ id }) => id);

let useAppStore: StoryStore;

const open = ({ section }: { readonly section: RulesSection }) =>
  render(<WorkspacePageScene tab="rules" section={section} />);

const failSaves = () =>
  useAppStore.setState({
    patchWorkspaceOverrides: vi.fn(async (): Promise<void> => {
      throw new Error('disk full');
    }),
  });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  stubStoryInvoke({
    permission_rule_list: [],
    permission_audit_list: [],
    budget_rule_list: [],
    budget_alerts_list: [],
    folder_git_probe: null,
    gh_run: { stdout: '', stderr: '', exitCode: 1 },
  });
});

afterEach(() => {
  cleanup();
});

const hasBand = ({ name }: { readonly name: string }) =>
  screen.queryAllByRole('region', { name }).length > 0 ||
  screen.queryAllByRole('heading', { name }).length > 0 ||
  screen.queryAllByRole('button', { name: new RegExp(`^${name}`) }).length > 0;

describe('the Rules tab', () => {
  it('lists five sections in a rail, with no selector at the top', async () => {
    open({ section: 'initiative' });

    const rail = await screen.findByRole('navigation', { name: 'Rules sections' }, WAIT);
    expect(
      within(rail)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Initiative', 'Limits', 'Instructions', 'Branches', 'Review replies']);
    expect(within(rail).queryByRole('combobox')).toBeNull();
  });

  it('moves along the rail with the arrow keys', async () => {
    open({ section: 'initiative' });

    const from = await screen.findByRole('button', { name: 'Initiative' }, WAIT);
    from.focus();
    fireEvent.keyDown(from, { key: 'ArrowDown' });
    expect(document.activeElement?.textContent).toBe('Limits');
    fireEvent.keyDown(document.activeElement ?? from, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(from);
  });

  it.each(SECTIONS.map((section) => ({ section })))(
    'opens $section with its question and the bands of today',
    async ({ section }) => {
      open({ section });

      await waitFor(() => {
        for (const name of BANDS_OF[section]) {
          expect(hasBand({ name })).toBe(true);
        }
      }, WAIT);
      const entry = rulesSectionEntryOf({ section });
      screen.getByText(entry.question);
      const rail = screen.getByRole('navigation', { name: 'Rules sections' });
      expect(
        within(rail).getByRole('button', { name: entry.label }).getAttribute('aria-current'),
      ).toBe('true');
    },
  );

  it('keeps the section in the address when the rail picks one', async () => {
    open({ section: 'initiative' });

    fireEvent.click(await screen.findByRole('button', { name: 'Branches' }, WAIT));

    expect(useAppStore.getState().appStudio).toEqual({
      kind: 'workspace',
      tab: 'rules',
      section: 'branches',
    });
  });

  it('shows how to merge only when it merges by itself', async () => {
    useAppStore.setState({
      saveWorkspaceValue: async ({ workspaceId, key, value }) => {
        useAppStore.setState((state) => ({
          workspaceValues: {
            ...state.workspaceValues,
            [workspaceId]: { ...state.workspaceValues[workspaceId], [key]: value },
          },
        }));
      },
      loadWorkspaceValue: async () => null,
    });
    open({ section: 'initiative' });

    expect(screen.queryByRole('tablist', { name: 'Merge method' })).toBeNull();
    await screen.findByRole('combobox', { name: 'Merge' }, WAIT);
    await pickFromListbox({ list: 'Merge', option: 'When checks pass' });

    expect(await screen.findByRole('tablist', { name: 'Merge method' }, WAIT)).toBeDefined();
    await pickFromListbox({ list: 'Merge', option: 'Never' });

    await waitFor(() => expect(screen.queryByRole('tablist', { name: 'Merge method' })).toBeNull());
  });

  it('keeps the old spend limit and says why when the save fails', async () => {
    open({ section: 'limits' });
    failSaves();

    const amount = await screen.findByLabelText<HTMLInputElement>(
      'Limit in dollars',
      undefined,
      WAIT,
    );
    const before = amount.value;
    fireEvent.focus(amount);
    fireEvent.change(amount, { target: { value: '40' } });
    fireEvent.submit(screen.getByRole('form', { name: 'Limit for new runs' }));

    expect((await screen.findByRole('alert', undefined, WAIT)).textContent).toContain('disk full');
    fireEvent.blur(amount);
    await waitFor(() => expect(amount.value).toBe(before));
  });

  it('opens an old address on the section that took its rows', async () => {
    render(<WorkspacePageScene tab="rules" section="spending" />);

    const entry = await screen.findByRole('button', { name: 'Limits' }, WAIT);
    expect(entry.getAttribute('aria-current')).toBe('true');
    screen.getByLabelText('Limit in dollars');
  });

  it('sends an old About you address to Settings', async () => {
    render(<WorkspacePageScene tab="rules" section="about-you" />);

    await waitFor(
      () =>
        expect(useAppStore.getState().appStudio).toEqual({
          kind: 'settings',
          focus: { scope: 'app', section: 'about-you' },
        }),
      WAIT,
    );
  });

  it('copies and restores from the menu of the page', async () => {
    open({ section: 'initiative' });

    fireEvent.click(await screen.findByRole('button', { name: 'More for this workspace' }, WAIT));
    fireEvent.click(
      await screen.findByRole('menuitem', { name: 'Put every rule back to default' }),
    );

    await waitFor(() =>
      expect(useAppStore.getState().appStudio).toMatchObject({
        kind: 'workspace',
        flow: 'restore',
      }),
    );
  });
});
