import { describe, expect, it } from 'vitest';
import { sameBriefRelaunchRefusalOf, type EarlierBrief } from './sameBriefRelaunchRefusalOf';

const TASK = 'Plan two stacked pull requests for ak/feat-retry in ledger-core.';

const planner = (overrides: Partial<EarlierBrief> = {}): EarlierBrief => ({
  role: 'planner',
  task: TASK,
  outcome: 'failed',
  reason: 'no_shell',
  ...overrides,
});

describe('a relaunch of the same role on the same brief', () => {
  it('lets one relaunch through and refuses the second with a one-line reason', () => {
    expect(sameBriefRelaunchRefusalOf({ role: 'planner', task: TASK, earlier: [planner()] })).toBe(
      null,
    );
    const refused = sameBriefRelaunchRefusalOf({
      role: 'planner',
      task: `  ${TASK.toUpperCase()} `,
      earlier: [planner(), planner({ outcome: 'completed', reason: 'delivered_with_note' })],
    });
    expect(refused).toContain('the planner role already ran this same brief 2 times');
    expect(refused).toContain('Change the brief to what this role can do');
    expect(refused).toContain('Nothing was started');
  });

  it('lets a changed brief, another role or a finished run through', () => {
    const twice = [planner(), planner()];
    expect(
      sameBriefRelaunchRefusalOf({
        role: 'planner',
        task: `${TASK} Read git log.`,
        earlier: twice,
      }),
    ).toBe(null);
    expect(sameBriefRelaunchRefusalOf({ role: 'scout', task: TASK, earlier: twice })).toBe(null);
    expect(
      sameBriefRelaunchRefusalOf({
        role: 'planner',
        task: TASK,
        earlier: [planner({ outcome: 'completed', reason: null }), planner({ outcome: 'stopped' })],
      }),
    ).toBe(null);
  });
});
