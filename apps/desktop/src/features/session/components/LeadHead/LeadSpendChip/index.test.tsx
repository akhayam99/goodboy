// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { AutoBudgetFacts } from '@goodboy/core/auto';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { brandId, type AutoTreeId, type WorkspaceId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../store/storyHarness';
import { autoLimitOpenEvent } from '../../../../auto/chat/autoLimitOpenEvent';
import type { LeadSpendFigures } from '../../../glance/leadSpendRowsOf';
import { LeadSpendChip } from '.';

const TREE_ID = brandId<AutoTreeId>({ value: 'tree-1' });

const SESSION = aSession({
  id: AUTO_SEED_SESSION,
  workspaceId: brandId<WorkspaceId>({ value: 'workspace-harborline' }),
});

const FIGURES: LeadSpendFigures = {
  chip: '$0.85',
  totalLabel: 'This run',
  rows: [
    { key: 'lead', label: 'Lead', value: '$0.60 · 70%', isWarning: true },
    { key: 'agent:implementer', label: 'Implementer', value: '$0.20', isWarning: false },
    { key: 'more', label: '2 more', value: '$0.05', isWarning: false },
  ],
};

const FACTS: AutoBudgetFacts = {
  capUsd: 5,
  spentUsd: 0.85,
  reservedUsd: 0.4,
  remainingUsd: 3.75,
  hasEstimate: false,
};

const show = () => {
  render(<LeadSpendChip session={SESSION} treeId={TREE_ID} facts={FACTS} figures={FIGURES} />);
  fireEvent.click(screen.getByRole('button', { name: 'Spend $0.85' }));
  return screen.getByRole('dialog', { name: 'Spend' });
};

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

describe('the spend chip of the Lead head', () => {
  it('names the spend only on the chip, with no limit in its name', () => {
    render(<LeadSpendChip session={SESSION} treeId={TREE_ID} facts={FACTS} figures={FIGURES} />);

    expect(screen.queryByRole('button', { name: /Limit/ })).toBeNull();
    screen.getByRole('button', { name: 'Spend $0.85' });
  });

  it('shows the total on top, then the Lead, the top agents and the rest folded', () => {
    const popover = show();

    const total = popover.querySelector('[data-spend-total]');
    expect(total?.textContent).toBe('This run$0.85');
    expect(
      within(popover)
        .getAllByRole('listitem')
        .map((row) => row.textContent),
    ).toEqual(['Lead$0.60 · 70%', 'Implementer$0.20', '2 more$0.05']);
  });

  it('says counted and reserved on one quiet line from the same figures as the limit', () => {
    const popover = show();

    expect(popover.querySelector('[data-spend-limit-line]')?.textContent).toBe(
      'Counted to limit $0.85 · Reserved $0.40',
    );
  });

  it('holds no limit form, and Change the limit opens the limit in the chat box and closes', () => {
    const opened = vi.fn();
    window.addEventListener(autoLimitOpenEvent({ treeId: TREE_ID }), opened);
    const popover = show();

    expect(within(popover).queryByRole('textbox')).toBeNull();
    expect(within(popover).queryByLabelText('Limit in dollars')).toBeNull();
    fireEvent.click(within(popover).getByRole('button', { name: 'Change the limit' }));

    expect(opened).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog', { name: 'Spend' })).toBeNull();
    window.removeEventListener(autoLimitOpenEvent({ treeId: TREE_ID }), opened);
  });
});
