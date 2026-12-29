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
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { AutoBudgetFacts } from '@goodboy/core/auto';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import {
  brandId,
  type AgentId,
  type AutoTreeId,
  type IsoDateTime,
  type ProviderName,
  type ProviderRunId,
  type TelemetryRecord,
  type TelemetryRecordId,
  type WorkspaceId,
} from '@goodboy/types';
import { aSession, anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { autoLimitOpenEvent } from '../../chat/autoLimitOpenEvent';
import type { LeadSpendFigures } from '../../../session/glance/leadSpendRowsOf';
import { LeadSpendChip } from '.';

const TREE_ID = brandId<AutoTreeId>({ value: 'tree-1' });

const SESSION = aSession({
  id: AUTO_SEED_SESSION,
  workspaceId: brandId<WorkspaceId>({ value: 'workspace-harborline' }),
});

const FIGURES: LeadSpendFigures = {
  chip: '$0.85',
  totalLabel: 'This request',
  requestUsd: 0.13,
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

type TurnParams = {
  readonly id: string;
  readonly provider: ProviderName;
  readonly model: string;
  readonly usd: number;
};

const turnOf = ({ id, provider, model, usd }: TurnParams): TelemetryRecord => ({
  id: brandId<TelemetryRecordId>({ value: id }),
  runId: brandId<ProviderRunId>({ value: `run-${id}` }),
  sessionId: AUTO_SEED_SESSION,
  kind: 'turn',
  provider,
  model,
  inputTokens: 100,
  outputTokens: 10,
  cachedInputTokens: 0,
  cacheCreationInputTokens: 0,
  estimatedCostUsd: usd,
  recordedAt: brandId<IsoDateTime>({ value: '2026-12-01T10:00:00.000Z' }),
});

const CLAUDE_TURN = turnOf({
  id: 'claude',
  provider: 'anthropic',
  model: 'claude-opus-5-6',
  usd: 0.85,
});

const COPILOT_TURN = turnOf({ id: 'copilot', provider: 'copilot', model: 'gpt-5.6', usd: 0 });

const OTHER_TURN = turnOf({ id: 'other', provider: 'copilot', model: 'gpt-5.6', usd: 0 });

const LEAD = anAgent({
  id: brandId<AgentId>({ value: 'agent-lead' }),
  sessionId: AUTO_SEED_SESSION,
  runId: CLAUDE_TURN.runId,
});

const HELPER = anAgent({
  id: brandId<AgentId>({ value: 'agent-helper' }),
  sessionId: AUTO_SEED_SESSION,
  parentAgentId: LEAD.id,
  runId: COPILOT_TURN.runId,
});

const OTHER = anAgent({
  id: brandId<AgentId>({ value: 'agent-other' }),
  sessionId: AUTO_SEED_SESSION,
  runId: OTHER_TURN.runId,
});

let useAppStore: StoryStore;

const show = () => {
  render(
    <LeadSpendChip
      session={SESSION}
      treeId={TREE_ID}
      rootAgentId={LEAD.id}
      facts={FACTS}
      figures={FIGURES}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Spent $0.85 of $5.00' }));
  return screen.getByRole('dialog', { name: 'Spend' });
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

describe('the spend chip of a run', () => {
  it('says what is spent of the limit on the chip, never a request', () => {
    render(
      <LeadSpendChip
        session={SESSION}
        treeId={TREE_ID}
        rootAgentId={LEAD.id}
        facts={FACTS}
        figures={FIGURES}
      />,
    );

    screen.getByRole('button', { name: 'Spent $0.85 of $5.00' });
    expect(screen.getByRole('button', { name: /Spent/ }).textContent).toBe('$0.85 of $5.00');
  });

  it('reads top down: spent of the limit, left, reserved, this request, then the agents', () => {
    const popover = show();

    expect(
      [...popover.querySelectorAll('[data-spend-figures] > *')].map((node) => node.textContent),
    ).toEqual([
      'Spent so far',
      '$0.85 of $5.00',
      'Left',
      '$3.75',
      'Reserved for the running turn',
      '$0.40',
      'This request',
      '$0.13',
    ]);
    expect(
      within(popover)
        .getAllByRole('listitem')
        .map((row) => row.textContent),
    ).toEqual(['Lead$0.60 · 70%', 'Implementer$0.20', '2 more$0.05']);
  });

  it('says the limit leaves out the turns of this Lead that have no price', () => {
    useAppStore.setState({
      sessionPhaseRuns: { [AUTO_SEED_SESSION]: [LEAD, HELPER, OTHER] },
      sessionTelemetry: { [AUTO_SEED_SESSION]: [CLAUDE_TURN, COPILOT_TURN, OTHER_TURN] },
    });

    within(show()).getByText("No price for 1 of 2 turns, so a limit can't include them");
  });

  it('says nothing about prices when every turn has one', () => {
    useAppStore.setState({
      sessionPhaseRuns: { [AUTO_SEED_SESSION]: [LEAD, OTHER] },
      sessionTelemetry: { [AUTO_SEED_SESSION]: [CLAUDE_TURN, OTHER_TURN] },
    });

    expect(within(show()).queryByText(/No price for/)).toBeNull();
  });

  it('holds every raise step and the one Change limit form', () => {
    const popover = show();

    within(popover).getByRole('button', { name: 'Raise budget by $5.00' });
    within(popover).getByRole('textbox', { name: 'New budget in dollars' });
    within(popover).getByRole('form', { name: 'Change limit' });
    expect(within(popover).queryByRole('button', { name: 'Change the limit' })).toBeNull();
  });

  it('holds the Change limit form for a Lead with no limit, without the raise control', () => {
    render(
      <LeadSpendChip
        session={SESSION}
        treeId={TREE_ID}
        rootAgentId={LEAD.id}
        facts={{ ...FACTS, capUsd: null, remainingUsd: null }}
        figures={FIGURES}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Spent $0.85' }));

    const popover = screen.getByRole('dialog', { name: 'Spend' });
    within(popover).getByRole('form', { name: 'Change limit' });
    expect(within(popover).queryByRole('button', { name: /Raise budget/ })).toBeNull();
  });

  it.each([
    { left: 3.75, tone: null },
    { left: 0.5, tone: 'warning' },
    { left: 0, tone: 'danger' },
  ])('marks the chip $tone with $left left of $5', ({ left, tone }) => {
    render(
      <LeadSpendChip
        session={SESSION}
        treeId={TREE_ID}
        rootAgentId={LEAD.id}
        facts={{ ...FACTS, remainingUsd: left }}
        figures={FIGURES}
      />,
    );

    expect(screen.getByRole('button', { name: /^Spent / }).getAttribute('data-spend-tone')).toBe(
      tone,
    );
  });

  it('opens from the limit event that the dock and the queue send', () => {
    render(
      <LeadSpendChip
        session={SESSION}
        treeId={TREE_ID}
        rootAgentId={LEAD.id}
        facts={FACTS}
        figures={FIGURES}
      />,
    );
    expect(screen.queryByRole('dialog', { name: 'Spend' })).toBeNull();

    act(() => {
      window.dispatchEvent(new Event(autoLimitOpenEvent({ treeId: TREE_ID })));
    });

    within(screen.getByRole('dialog', { name: 'Spend' })).getByRole('form', {
      name: 'Change limit',
    });
  });
});
