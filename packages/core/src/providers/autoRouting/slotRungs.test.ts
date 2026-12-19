import { describe, expect, it } from 'vitest';
import { AUTO_JOBS, JOBS } from '../../auto/jobs';
import { SELECTABLE_AGENT_ROLES } from '../../roles';
import { TASKS } from '../../settings/tasks';
import { RUNGS } from './effortLadder';
import { rungForStep, SLOT_RUNGS } from './slotRungs';

const ROLE_IDS = [...SELECTABLE_AGENT_ROLES];

const TASK_IDS = TASKS.map((task) => task.id);

const indexOf = (rung: (typeof RUNGS)[number]): number => RUNGS.indexOf(rung);

const TIER_ROWS = {
  light: ['light', 'light', 'standard'],
  builder: ['light', 'standard', 'hard'],
  reviewer: ['standard', 'hard', 'hard'],
  checker: ['standard', 'hard', 'top'],
  planner: ['hard', 'hard', 'top'],
} as const;

describe('the tier of a job', () => {
  it('names the rung of every job by size from the tier of its row', () => {
    for (const job of AUTO_JOBS) {
      const [small, normal, large] = TIER_ROWS[JOBS[job].tier];
      expect(rungForStep({ slot: job, size: 'small' }), job).toBe(small);
      expect(rungForStep({ slot: job, size: null }), job).toBe(normal);
      expect(rungForStep({ slot: job, size: 'large' }), job).toBe(large);
    }
  });

  it('runs a scribe sub of a top implementer on the light tier', () => {
    expect(JOBS.scribe.tier).toBe('light');
    expect(rungForStep({ slot: 'scribe', size: 'large' })).toBe('standard');
    expect(rungForStep({ slot: 'scribe', size: null })).toBe('light');
  });
});

describe('SLOT_RUNGS', () => {
  it('names a rung for every role and every background task', () => {
    for (const slot of [...ROLE_IDS, ...TASK_IDS]) {
      expect(SLOT_RUNGS[slot], slot).toBeDefined();
    }
  });

  it('moves a role at most one rung from its normal rung', () => {
    for (const slot of [...ROLE_IDS, ...TASK_IDS]) {
      const { small, normal, large } = SLOT_RUNGS[slot];
      expect(indexOf(normal) - indexOf(small), `${slot} small`).toBeGreaterThanOrEqual(0);
      expect(indexOf(normal) - indexOf(small), `${slot} small`).toBeLessThanOrEqual(1);
      expect(indexOf(large) - indexOf(normal), `${slot} large`).toBeGreaterThanOrEqual(0);
      expect(indexOf(large) - indexOf(normal), `${slot} large`).toBeLessThanOrEqual(1);
    }
  });

  it('never puts an agent role on the quick rung', () => {
    for (const role of ROLE_IDS) {
      expect(SLOT_RUNGS[role].small, role).not.toBe('quick');
    }
  });

  it('keeps the planner on Hard and gives Top only to a large step', () => {
    expect(SLOT_RUNGS.planner.small).toBe('hard');
    expect(SLOT_RUNGS.planner.normal).toBe('hard');
    expect(SLOT_RUNGS.planner.large).toBe('top');
  });

  it('keeps the reviewer on Hard for a normal or large step and the investigator on Top for a large one', () => {
    expect(SLOT_RUNGS.reviewer).toEqual({ small: 'standard', normal: 'hard', large: 'hard' });
    expect(SLOT_RUNGS.investigator).toEqual({ small: 'standard', normal: 'hard', large: 'top' });
    expect(SLOT_RUNGS['ci-debugger']).toEqual(SLOT_RUNGS.investigator);
  });

  it('keeps a background task on one rung whatever the size of the step', () => {
    for (const task of TASK_IDS) {
      const { small, normal, large } = SLOT_RUNGS[task];
      expect([small, large], task).toEqual([normal, normal]);
    }
  });

  it('puts the five writing jobs on quick, re-checks and Scribe on light, voice on standard', () => {
    for (const task of [
      'summarizer',
      'learnings',
      'prose_polish',
      'agent_naming',
      'issue_brief',
    ] as const) {
      expect(SLOT_RUNGS[task].normal, task).toBe('quick');
    }
    expect(SLOT_RUNGS.recheck.normal).toBe('light');
    expect(SLOT_RUNGS.pr_draft.normal).toBe('light');
    expect(SLOT_RUNGS.workflow_orchestrator.normal).toBe('standard');
    expect(SLOT_RUNGS.voice_coordinator.normal).toBe('standard');
  });
});

describe('rungForStep', () => {
  it('reads the normal rung without a size and the moved rung with one', () => {
    expect(rungForStep({ slot: 'implementer' })).toBe('standard');
    expect(rungForStep({ slot: 'implementer', size: null })).toBe('standard');
    expect(rungForStep({ slot: 'implementer', size: 'medium' })).toBe('standard');
    expect(rungForStep({ slot: 'implementer', size: 'small' })).toBe('light');
    expect(rungForStep({ slot: 'implementer', size: 'large' })).toBe('hard');
    expect(rungForStep({ slot: 'investigator', size: 'large' })).toBe('top');
    expect(rungForStep({ slot: 'planner', size: null })).toBe('hard');
    expect(rungForStep({ slot: 'planner', size: 'large' })).toBe('top');
    expect(rungForStep({ slot: 'reviewer', size: 'large' })).toBe('hard');
  });
});
