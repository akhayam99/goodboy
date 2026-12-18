import type { WorkflowRoutingAvailabilitySnapshot } from '@goodboy/core/orchestrator';
import { MODEL_CATALOGS } from '@goodboy/core/providers';
import { describe, expect, it } from 'vitest';
import { childRoutingRefusal } from './childRoutingRefusal';

const AVAILABILITY: WorkflowRoutingAvailabilitySnapshot = {
  connectedProviders: ['anthropic', 'codex', 'cursor'],
  coolingDownProviders: [],
  budgetBlockedProviders: [],
  isSessionBudgetBlocked: false,
  isRunBudgetBlocked: false,
  nowMs: 0,
};

const BASE = {
  role: 'implementer',
  connected: ['anthropic', 'codex', 'cursor'],
  pool: ['anthropic', 'codex', 'cursor'],
  availability: AVAILABILITY,
  menu: [],
  cooldowns: {},
  nowMs: 0,
} as const;

describe('childRoutingRefusal', () => {
  it('says the plan does not offer the models when the account refused every visible one', () => {
    const message = childRoutingRefusal({
      ...BASE,
      connected: ['codex'],
      refused: { codex: MODEL_CATALOGS.codex.map((model) => model.key) },
    });

    expect(message).toContain('Codex: plan does not offer these models.');
  });

  it('says every model is hidden when Settings hides them all', () => {
    const message = childRoutingRefusal({
      ...BASE,
      connected: ['codex'],
      hidden: { codex: MODEL_CATALOGS.codex.map((model) => model.key) },
    });

    expect(message).toContain('Codex: every model is hidden in Settings.');
  });

  it('names Cursor and Codex with their own reason for every role, confinement never among them', () => {
    for (const role of ['implementer', 'scout', 'git'] as const) {
      const message = childRoutingRefusal({ ...BASE, role, connected: ['cursor', 'codex'] });

      expect(message).toContain('Cursor:');
      expect(message).toContain('Codex:');
      expect(message).not.toContain('confined');
      expect(message).not.toContain('never writes');
    }
  });
});
