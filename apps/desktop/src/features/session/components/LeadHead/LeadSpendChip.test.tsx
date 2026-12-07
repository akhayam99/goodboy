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
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { AutoBudgetFacts } from '@goodboy/core/auto';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { brandId, type AutoTreeId, type WorkspaceId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../store/storyHarness';
import { autoLimitOpenEvent } from '../../../auto/chat/autoLimitOpenEvent';
import type { LeadSpendFigures } from '../../glance/leadSpendRowsOf';
import { LeadSpendChip } from './LeadSpendChip';

const TREE_ID = brandId<AutoTreeId>({ value: 'tree-1' });

const SESSION = aSession({
  id: AUTO_SEED_SESSION,
  workspaceId: brandId<WorkspaceId>({ value: 'workspace-harborline' }),
});

const FIGURES: LeadSpendFigures = {
  chip: '$0.85',
  rows: [
    { key: 'total', label: 'This run', value: '$0.85', isWarning: false },
    { key: 'lead', label: 'Lead', value: '$0.60', isWarning: false },
    { key: 'agents', label: 'Agents', value: '$0.25', isWarning: false },
    { key: 'share', label: 'Lead share', value: '70%', isWarning: true },
  ],
};

const FACTS: AutoBudgetFacts = {
  capUsd: 5,
  spentUsd: 0.85,
  reservedUsd: 0,
  remainingUsd: 4.15,
  hasEstimate: false,
};

const show = () => {
  render(<LeadSpendChip session={SESSION} treeId={TREE_ID} facts={FACTS} figures={FIGURES} />);
  fireEvent.click(screen.getByRole('button', { name: /^Spend \$0\.85\. Limit: / }));
  return screen.getByRole('dialog', { name: 'Spend and limit' });
};

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

describe('the spend chip of the Lead head', () => {
  it('says the run spend on the chip and the split of Lead and agents in the popover', () => {
    const popover = show();

    within(popover).getByText('This run');
    within(popover).getByText('Lead');
    within(popover).getByText('Agents');
    within(popover).getByText('Lead share');
    within(popover).getByText('Counted to limit');
  });

  it('draws the Lead share in the warning tone when it is over the mark', () => {
    const popover = show();

    expect(within(popover).getByText('70%').className).toContain('text-warning');
    expect(within(popover).getByText('$0.60').className).toContain('text-foreground');
  });

  it('holds no limit form, and Change the limit opens the limit in the chat box and closes', () => {
    const opened = vi.fn();
    window.addEventListener(autoLimitOpenEvent({ treeId: TREE_ID }), opened);
    const popover = show();

    expect(within(popover).queryByLabelText('Limit in dollars')).toBeNull();
    fireEvent.click(within(popover).getByRole('button', { name: 'Change the limit' }));

    expect(opened).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog', { name: 'Spend and limit' })).toBeNull();
    window.removeEventListener(autoLimitOpenEvent({ treeId: TREE_ID }), opened);
  });
});
