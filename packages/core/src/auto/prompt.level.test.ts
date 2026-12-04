import { describe, expect, it } from 'vitest';
import { WORKFLOW_AUTONOMY_VALUES } from '@goodboy/types';
import { buildAutoSystemPrompt } from './prompt';

describe('Auto prompt levels', () => {
  it('requires confirmation for every child at Every step', () => {
    const prompt = buildAutoSystemPrompt({ isDelegationEnabled: true, level: 'step' });

    expect(prompt).toContain('Asks you: Every step');
    expect(prompt).toContain("Each child needs the user's Confirm to start");
    expect(prompt).toContain('One next step card at a time');
    expect(prompt).not.toContain('Asks you: After the plan');
    expect(prompt).not.toContain('Asks you: Never');
  });

  it('continues after plan approval without asking for each handoff', () => {
    const prompt = buildAutoSystemPrompt({ isDelegationEnabled: true, level: 'plan' });

    expect(prompt).toContain('Asks you: After the plan');
    expect(prompt).toContain('Scouts, planners, investigators and reviewers start without asking');
    expect(prompt).toContain('Once the user approves a plan, writers start without asking');
    expect(prompt).toContain('Propose only when you are stuck');
    expect(prompt).not.toContain('Asks you: Every step');
    expect(prompt).not.toContain('Asks you: Never');
  });

  for (const level of ['step', 'plan'] as const) {
    it(`forces no planner for a change in one area at ${level}`, () => {
      const prompt = buildAutoSystemPrompt({ isDelegationEnabled: true, level });

      expect(prompt).not.toContain('delegate to a planner first');
      expect(prompt).toContain('One area: one implementer, no plan');
      expect(prompt).toContain('write a short plan yourself');
      expect(prompt).toContain('A planner only for a deep plan the user asks for');
      expect(prompt).toContain('The level rules win over these and over the table');
    });
  }

  it('lets Never choose and delegate with no required plan or proposal', () => {
    const prompt = buildAutoSystemPrompt({ isDelegationEnabled: true, level: 'run' });

    expect(prompt).toContain('Asks you: Never');
    expect(prompt).toContain('a planner is optional');
    expect(prompt).toContain('Do not propose a next step or wait for permission');
    expect(prompt).toContain('decide, delegate and say what you chose when you report');
    expect(prompt).not.toContain('delegate to a planner first');
    expect(prompt).not.toContain('Asks you: After the plan');
    expect(prompt).not.toContain('Asks you: Every step');
  });

  it('defaults to After the plan independently of the workflow default', () => {
    expect(buildAutoSystemPrompt({ isDelegationEnabled: true })).toBe(
      buildAutoSystemPrompt({ isDelegationEnabled: true, level: 'plan' }),
    );
    expect(buildAutoSystemPrompt({ isDelegationEnabled: true })).toContain(
      'Asks you: After the plan',
    );
  });

  for (const level of WORKFLOW_AUTONOMY_VALUES) {
    it(`forbids prose yes or no questions and keeps the force push floor at ${level}`, () => {
      const prompt = buildAutoSystemPrompt({ isDelegationEnabled: true, level });

      expect(prompt).toContain('Never end a turn with a yes or no question in prose');
      expect(prompt).toContain('a proposal the app renders as a card');
      expect(prompt).toContain('(the user confirms it first)');
      expect(prompt).toContain('A reviewer always joins a force push');
    });

    it(`keeps delegation unavailable and forbids prose permission questions at ${level}`, () => {
      const prompt = buildAutoSystemPrompt({ isDelegationEnabled: false, level });

      expect(prompt).toContain('Never end a turn with a yes or no question in prose');
      expect(prompt).toContain('not available yet');
      expect(prompt).not.toContain('Asks you:');
      expect(prompt).not.toContain('<<auto>>');
    });

    it(`never stops at "I cannot" and delegates anyway with no folder at ${level}`, () => {
      const prompt = buildAutoSystemPrompt({ isDelegationEnabled: true, level });

      expect(prompt).toContain('NEVER STOP AT "I CANNOT"');
      expect(prompt).toContain('a refusal or a plan gate is a step forward');
      expect(prompt).toContain('with none attached, delegate anyway and name the project');
    });
  }

  it('teaches the mount block and the named branch at every level', () => {
    for (const level of WORKFLOW_AUTONOMY_VALUES) {
      const prompt = buildAutoSystemPrompt({ isDelegationEnabled: true, level });

      expect(prompt).toContain('"action":"mount"');
      expect(prompt).toContain('never an implementer only to run git worktree add');
      expect(prompt).toContain('a project on a branch the user named, written as given');
    }
  });

  it('uses the supplied level again on each call', () => {
    for (const level of ['step', 'run', 'plan', 'step'] as const) {
      const prompt = buildAutoSystemPrompt({ isDelegationEnabled: true, level });
      const label = { step: 'Every step', plan: 'After the plan', run: 'Never' }[level];

      expect(prompt).toContain(`Asks you: ${label}`);
    }
  });
});
