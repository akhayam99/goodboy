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

    expect(message).toContain('Codex: every model is hidden in Models.');
  });

  it('says a provider cannot limit its shell to git commands, for the git job only', () => {
    const message = childRoutingRefusal({ ...BASE, role: 'git', connected: ['cursor', 'codex'] });

    expect(message).toContain(
      'Cursor: cannot limit its shell to git commands, so it never runs the git agent.',
    );
    expect(message).toContain('Codex: cannot limit its shell to git commands');
  });

  it.each([
    ['codex', 'Codex'],
    ['copilot', 'Copilot'],
    ['cursor', 'Cursor'],
  ] as const)('says a scout of %s cannot use the browser, for browser work only', (id, label) => {
    const scout = { ...BASE, role: 'scout', connected: [id], pool: [id] } as const;

    expect(childRoutingRefusal({ ...scout, isInBrowser: true })).toContain(
      `${label}: cannot use the browser in a scout.`,
    );
    expect(childRoutingRefusal(scout)).not.toContain('browser');
  });

  it('names Cursor and Codex with their own reason for every role, confinement never among them', () => {
    for (const role of ['implementer', 'scout'] as const) {
      const message = childRoutingRefusal({ ...BASE, role, connected: ['cursor', 'codex'] });

      expect(message).toContain('Cursor:');
      expect(message).toContain('Codex:');
      expect(message).not.toContain('confined');
      expect(message).not.toContain('never writes');
    }
  });
});
