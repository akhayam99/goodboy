import { describe, expect, it } from 'vitest';
import type { AgentTaskLabel } from '../../../auto/agentTaskLabelOf';
import { agentPageTitleOf } from './agentPageTitleOf';

const TASK: AgentTaskLabel = {
  kind: 'implementer',
  role: 'Implementer',
  title: 'Cap the ledger-core retry',
};

describe('agentPageTitleOf', () => {
  it('names a child like its card, the number then the task', () => {
    expect(
      agentPageTitleOf({
        name: 'Implementer',
        kind: 'implementer',
        label: 'Implementer 5',
        task: TASK,
        brief: null,
      }),
    ).toBe('Implementer 5 · Cap the ledger-core retry');
  });

  it('keeps the number before a name the user gave', () => {
    expect(
      agentPageTitleOf({
        name: 'Ledger retry review',
        kind: 'implementer',
        label: 'Implementer 5',
        task: TASK,
        brief: null,
      }),
    ).toBe('Implementer 5 · Ledger retry review');
  });

  it('says the role and the first line of the brief for an agent with no run', () => {
    expect(
      agentPageTitleOf({
        name: 'Planner',
        kind: 'planner',
        label: null,
        task: null,
        brief: '\nPlan the retry window\nKeep payments-api out of it.',
      }),
    ).toBe('Planner · Plan the retry window');
  });

  it('names a Lead by its ask alone, and an agent with nothing asked by its name', () => {
    expect(
      agentPageTitleOf({
        name: 'Lead',
        kind: 'auto',
        label: null,
        task: null,
        brief: 'Fix the drawer',
      }),
    ).toBe('Fix the drawer');
    expect(
      agentPageTitleOf({ name: 'Planner', kind: 'planner', label: null, task: null, brief: null }),
    ).toBe('Planner');
  });
});
