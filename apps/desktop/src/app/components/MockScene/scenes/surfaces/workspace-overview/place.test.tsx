// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../../shared/lib/db', async () =>
  (await import('../../../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import { formatUsd } from '@goodboy/ui';
import { useWorkspaceSpend } from '../../../../../../features/budget/hooks/useWorkspaceSpend';
import { impactWindowStart } from '../../../../../../features/impact/lib';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  stubStoryInvoke,
} from '../../../../../../store/storyHarness';
import { MOCK_SCENES } from '../../../registry';
import { WORKSPACE_OVERVIEW_SCENES } from './place';

const WAIT = { timeout: 15_000 };

const CARD_TITLES = [
  'Projects',
  'Providers and spend',
  'Open pull requests',
  'Rules',
  'Accounts',
  'Who works here',
  'This month',
] as const;

const cardOf = ({ title }: { readonly title: string }): HTMLElement => {
  const section = Array.from(document.querySelectorAll('section')).find((candidate) =>
    (candidate.textContent ?? '').startsWith(title),
  );
  if (section === undefined) {
    throw new Error(`no card named ${title}`);
  }
  return section;
};

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  stubStoryInvoke({
    gh_run: () => '',
    integration_credential_has_secret: () => true,
    linear_validate_connection: { id: 'user-mara', name: 'Mara Quint' },
  });
});

afterEach(() => {
  cleanup();
});

describe('the Overview scenes', () => {
  it('registers both scenes for the capture', () => {
    expect(Object.keys(WORKSPACE_OVERVIEW_SCENES).sort()).toEqual([
      'workspace-overview',
      'workspace-overview-empty',
    ]);
    expect(MOCK_SCENES['workspace-overview']).toBe(WORKSPACE_OVERVIEW_SCENES['workspace-overview']);
  });

  it('opens on Overview, the first tab', async () => {
    const Scene = WORKSPACE_OVERVIEW_SCENES['workspace-overview'];
    render(<Scene />);

    expect(await screen.findByText('Providers and spend', {}, WAIT)).toBeDefined();
    const tabs = screen.getAllByRole('tab').map((tab) => tab.textContent);
    expect(tabs[0]).toBe('Overview');
    expect(screen.getByRole('tab', { name: 'Overview' }).getAttribute('aria-selected')).toBe(
      'true',
    );
  });

  it('shows the details line and the Edit details link in the head', async () => {
    const Scene = WORKSPACE_OVERVIEW_SCENES['workspace-overview'];
    render(<Scene />);

    expect(
      await screen.findByText(
        'A client · Payments platform: ledger, public API and merchant notices',
        {},
        WAIT,
      ),
    ).toBeDefined();
    screen.getByRole('button', { name: 'Edit details' });
  });

  it('renders every card from the store', async () => {
    const Scene = WORKSPACE_OVERVIEW_SCENES['workspace-overview'];
    render(<Scene />);

    await screen.findByText('Providers and spend', {}, WAIT);
    for (const title of CARD_TITLES) {
      expect(cardOf({ title })).toBeDefined();
    }
    const projects = within(cardOf({ title: 'Projects' }));
    projects.getByText('5 repos · 2 plain folders');
    projects.getByText('Settles payments and writes the ledger');
    projects.getAllByText('No description');
    projects.getAllByText('No open work');
    projects.getByText('cascadia-settlement-reconciliation-service');
    const notices = projects.getByRole('button', { name: /^Edit acme-merchant-notices\. / });
    expect((notices.getAttribute('aria-label') ?? '').split('. ').slice(1).join('. ')).toHaveLength(
      120,
    );
    const requests = within(cardOf({ title: 'Open pull requests' }));
    requests.getByText('4 pull requests open');
    requests.getByText('Draft');
    const accounts = within(cardOf({ title: 'Accounts' }));
    accounts.getByText('robin-hale · all workspaces');
    accounts.getByText('Robin Hale · A different key for Harborline');
    const workers = within(cardOf({ title: 'Who works here' }));
    workers.getByText('Lead and 4 workflows');
    workers.getByText('Fix a bug ran 8 times this month');
    const rules = within(cardOf({ title: 'Rules' }));
    rules.getByText('3 · Works on its own');
  });

  it('drops the reviewer part because the Board data has no reviewer', async () => {
    const Scene = WORKSPACE_OVERVIEW_SCENES['workspace-overview'];
    render(<Scene />);

    await screen.findByText('Providers and spend', {}, WAIT);
    const rows = within(cardOf({ title: 'Open pull requests' })).getAllByRole('listitem');
    expect(rows).toHaveLength(4);
    for (const row of rows) {
      expect(row.textContent).not.toContain('·');
    }
  });

  it('shows the same spent and limit as Impact Spend', async () => {
    const Scene = WORKSPACE_OVERVIEW_SCENES['workspace-overview'];
    render(<Scene />);
    await screen.findByText('Providers and spend', {}, WAIT);

    const sinceMs = impactWindowStart({ windowId: 'last30', nowMs: Date.now() });
    const { result } = renderHook(() => useWorkspaceSpend({ sinceMs }));
    const entries = result.current.providers;
    expect(entries.length).toBeGreaterThan(0);

    const providersCard = within(cardOf({ title: 'Providers and spend' }));
    for (const entry of entries) {
      const budget = entry.budget;
      expect(budget).not.toBeNull();
      providersCard.getByText(formatUsd(entry.spentUsd));
      providersCard.getByText(`of ${formatUsd(budget?.capUsd ?? 0)}`);
    }
    const spent = entries.reduce((sum, entry) => sum + entry.spentUsd, 0);
    const limit = entries.reduce((sum, entry) => sum + (entry.budget?.capUsd ?? 0), 0);
    const month = within(cardOf({ title: 'This month' }));
    month.getByText(`${formatUsd(spent)} of ${formatUsd(limit)}`);
  });

  it('opens the Rules tab at Initiative from Open rules', async () => {
    const Scene = WORKSPACE_OVERVIEW_SCENES['workspace-overview'];
    render(<Scene />);
    await screen.findByText('Providers and spend', {}, WAIT);

    fireEvent.click(within(cardOf({ title: 'Rules' })).getByRole('button', { name: 'Open rules' }));

    const useAppStore = await importStore();
    expect(useAppStore.getState().appStudio).toEqual({
      kind: 'workspace',
      tab: 'rules',
      section: 'initiative',
    });
  });

  it('shows the empty form of every card, none of them hollow', async () => {
    const Scene = WORKSPACE_OVERVIEW_SCENES['workspace-overview-empty'];
    render(<Scene />);

    await screen.findByText('Providers and spend', {}, WAIT);
    expect(screen.queryByRole('button', { name: 'Edit details' })).not.toBeNull();
    for (const title of CARD_TITLES) {
      const card = cardOf({ title });
      const text = card.textContent ?? '';
      expect(text.length).toBeGreaterThan(title.length + 'Open Impact'.length);
      expect(within(card).getAllByRole('button').length).toBeGreaterThanOrEqual(1);
    }
    within(cardOf({ title: 'Projects' })).getByText(/No projects yet/);
    within(cardOf({ title: 'Accounts' })).getByText(/No account is connected/);
  });
});
