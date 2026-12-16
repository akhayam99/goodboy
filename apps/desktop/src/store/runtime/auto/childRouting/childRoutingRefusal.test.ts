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

  it('says Cursor cannot be confined for a role that writes, and nothing about reading', () => {
    const writer = childRoutingRefusal({ ...BASE, connected: ['cursor'] });
    const reader = childRoutingRefusal({ ...BASE, role: 'scout', connected: ['cursor'] });

    expect(writer).toContain('Cursor: cannot be confined to a worktree, so it never writes code');
    expect(reader).not.toContain('cannot be confined');
  });

  it('says why the git agent does not run on Codex', () => {
    const message = childRoutingRefusal({ ...BASE, role: 'git', connected: ['codex'] });

    expect(message).toContain('Codex: cannot limit its shell to git commands');
  });
});
