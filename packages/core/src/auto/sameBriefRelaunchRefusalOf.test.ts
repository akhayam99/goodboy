import { describe, expect, it } from 'vitest';
import { sameBriefRelaunchRefusalOf, type EarlierBrief } from './sameBriefRelaunchRefusalOf';

const LEDGER = { mountId: 'mount-ledger-core', branch: 'ak/feat-retry' };

const TASK = 'Plan two stacked pull requests for ak/feat-retry in ledger-core.';

const planner = (overrides: Partial<EarlierBrief> = {}): EarlierBrief => ({
  role: 'planner',
  task: TASK,
  target: LEDGER,
  isFresh: true,
  outcome: 'failed',
  reason: 'no_shell',
  ...overrides,
});

describe('a relaunch of the same role on the same brief', () => {
  it('lets one relaunch through and refuses the second with a one-line reason', () => {
    expect(
      sameBriefRelaunchRefusalOf({
        role: 'planner',
        task: TASK,
        target: LEDGER,
        earlier: [planner()],
      }),
    ).toBe(null);
    const refused = sameBriefRelaunchRefusalOf({
      role: 'planner',
      task: `  ${TASK.toUpperCase()} `,
      target: LEDGER,
      earlier: [planner(), planner({ outcome: 'completed', reason: 'delivered_with_note' })],
    });
    expect(refused).toContain('the planner role already ran this same brief 2 times');
    expect(refused).toContain('Change the brief to what this role can do');
    expect(refused).toContain('It was started anyway');
  });

  it('lets a changed brief, another role or a finished run through', () => {
    const twice = [planner(), planner()];
    expect(
      sameBriefRelaunchRefusalOf({
        role: 'planner',
        task: `${TASK} Read git log.`,
        target: LEDGER,
        earlier: twice,
      }),
    ).toBe(null);
    expect(
      sameBriefRelaunchRefusalOf({ role: 'scout', task: TASK, target: LEDGER, earlier: twice }),
    ).toBe(null);
    expect(
      sameBriefRelaunchRefusalOf({
        role: 'planner',
        task: TASK,
        target: LEDGER,
        earlier: [planner({ outcome: 'completed', reason: null }), planner({ outcome: 'stopped' })],
      }),
    ).toBe(null);
  });

  it('counts only runs on the same mount and branch', () => {
    const twice = [planner(), planner()];
    for (const target of [
      { mountId: 'mount-payments-api', branch: 'ak/feat-retry' },
      { mountId: 'mount-ledger-core', branch: 'ak/fix-export' },
    ]) {
      expect(
        sameBriefRelaunchRefusalOf({ role: 'planner', task: TASK, target, earlier: twice }),
      ).toBe(null);
    }
  });

  it('never counts an earlier proposal, continue or revise', () => {
    expect(
      sameBriefRelaunchRefusalOf({
        role: 'planner',
        task: TASK,
        target: LEDGER,
        earlier: [planner({ isFresh: false }), planner({ isFresh: false }), planner()],
      }),
    ).toBe(null);
  });
});
