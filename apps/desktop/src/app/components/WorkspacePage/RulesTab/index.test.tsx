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
  RULES_GROUPS,
  rulesSectionEntryOf,
  type RulesSection,
} from '../../../../features/workspace/rulesSection';
import { PROVIDER_LIMITS_COPY } from '../../../../features/budget/providerLimitsCopy';
import { DEFAULT_MODE_COPY } from '../../../../features/permissions/defaultModeCopy';
import { NAMES } from '../../../../shared/utils/names';
import { WorkspacePageScene } from '../../MockScene/scenes/surfaces/workspace-page/WorkspacePageScene';

const WAIT = { timeout: 15_000 };

const BANDS_OF: Readonly<Record<RulesSection, ReadonlyArray<string>>> = {
  'about-you': ['About you', NAMES.howAgentsAnswer],
  guidance: ['Guidance', 'Projects'],
  initiative: ['New runs', NAMES.pullRequestsAndMerging, 'Advanced'],
  permissions: [DEFAULT_MODE_COPY.band, 'Rules', 'Recent decisions'],
  spending: [NAMES.spendEachRun, PROVIDER_LIMITS_COPY.band],
  trust: ['Repository agent config', 'Secrets in saved scripts'],
  branches: ['Naming', 'After merge'],
  'replies-and-commits': ['How replies read', 'After a reply', 'Commits'],
};

const SECTIONS: ReadonlyArray<RulesSection> = RULES_GROUPS.flatMap((group) =>
  group.sections.map((section): RulesSection => section.id),
);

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
  screen.queryAllByRole('button', { name }).length > 0;

describe('the Rules tab', () => {
  it('lists three groups and eight sections in a rail, with no selector at the top', async () => {
    open({ section: 'initiative' });

    const rail = await screen.findByRole('navigation', { name: 'Rules sections' }, WAIT);
    expect(
      within(rail)
        .getAllByRole('list')
        .map((list) => list.getAttribute('aria-label')),
    ).toEqual(['What agents know', 'What agents may do', 'What their work follows']);
    expect(
      within(rail)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual([
      'About you',
      'Guidance',
      'Initiative',
      'Permissions',
      'Spend',
      'Trust',
      'Branches',
      'Replies and commits',
    ]);
    expect(within(rail).queryByRole('combobox')).toBeNull();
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
      expect(screen.getByRole('button', { name: entry.label }).getAttribute('aria-current')).toBe(
        'true',
      );
    },
  );

  it('keeps the section in the address when the rail picks one', async () => {
    open({ section: 'initiative' });

    fireEvent.click(await screen.findByRole('button', { name: 'Spend' }, WAIT));

    expect(useAppStore.getState().appStudio).toEqual({
      kind: 'workspace',
      tab: 'rules',
      section: 'spending',
    });
  });

  it('shows Merge method only when Merging is Merge when green', async () => {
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
    fireEvent.click(await screen.findByText('Merge when green', undefined, WAIT));

    expect(await screen.findByRole('tablist', { name: 'Merge method' }, WAIT)).toBeDefined();
    fireEvent.click(screen.getByText('Never merge'));

    await waitFor(() => expect(screen.queryByRole('tablist', { name: 'Merge method' })).toBeNull());
  });

  it('keeps the old spend limit and says why when the save fails', async () => {
    open({ section: 'spending' });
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

  it('points Guidance at the Projects tab and sets nothing', async () => {
    open({ section: 'guidance' });

    fireEvent.click(await screen.findByRole('button', { name: 'Open Projects' }, WAIT));

    expect(useAppStore.getState().appStudio).toEqual({
      kind: 'workspace',
      tab: 'projects',
      section: null,
    });
  });
});
