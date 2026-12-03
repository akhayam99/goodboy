import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { leadEvalOutcomeOf } from './leadEvalOutcomeOf';
import { leadEvalPromptOf } from './leadEvalPromptOf';
import { LEAD_EVAL_SCENARIOS, type LeadEvalMove } from './leadEvalScenarios';
import { leadEvalVerdictOf } from './leadEvalVerdictOf';

type RecordingParams = {
  readonly id: LeadEvalMove;
};

const recordingOf = ({ id }: RecordingParams): string =>
  readFileSync(new URL(`./recordings/${id}.txt`, import.meta.url), 'utf8');

const delegateOf = (child: Readonly<Record<string, unknown>>): string =>
  `<<auto>>${JSON.stringify({ action: 'delegate', requestId: 'r1', children: [child] })}<</auto>>`;

const scenarioOf = ({ id }: RecordingParams) => {
  const found = LEAD_EVAL_SCENARIOS.find((scenario) => scenario.id === id);
  if (found === undefined) {
    throw new Error(`no scenario ${id}`);
  }
  return found;
};

describe('the Lead scenarios, replayed from a recorded cheap run', () => {
  it.each(LEAD_EVAL_SCENARIOS)('$id: agent count and plan match the move', (scenario) => {
    const outcome = leadEvalOutcomeOf({ reply: recordingOf({ id: scenario.id }) });

    expect(leadEvalVerdictOf({ expected: scenario.expected, outcome })).toEqual([]);
  });

  it('a typo or a small change starts one light writer and no plan', () => {
    for (const id of ['typo', 'small'] as const) {
      const outcome = leadEvalOutcomeOf({ reply: recordingOf({ id }) });

      expect(outcome.agentCount).toBe(1);
      expect(outcome.hasPlan).toBe(false);
      expect(outcome.isAllLight).toBe(true);
    }
  });

  it('one area starts one implementer and no plan', () => {
    const outcome = leadEvalOutcomeOf({ reply: recordingOf({ id: 'area' }) });

    expect(outcome.roles).toEqual(['implementer']);
    expect(outcome.hasPlan).toBe(false);
  });

  it('two repos with an order ask for a plan', () => {
    const outcome = leadEvalOutcomeOf({ reply: recordingOf({ id: 'ordered' }) });

    expect(outcome.hasPlan).toBe(true);
  });
});

describe('the Lead eval can fail', () => {
  it('flags a planner for a small change', () => {
    const outcome = leadEvalOutcomeOf({
      reply: delegateOf({ role: 'planner', title: 'Plan', task: 't', reason: 'r' }),
    });

    expect(leadEvalVerdictOf({ expected: scenarioOf({ id: 'small' }).expected, outcome })).toEqual(
      expect.arrayContaining(['a plan was asked for']),
    );
  });

  it('flags a standard implementer for a small change', () => {
    const outcome = leadEvalOutcomeOf({
      reply: delegateOf({
        role: 'implementer',
        title: 'Raise limit',
        task: 't',
        reason: 'r',
        difficulty: 'standard',
      }),
    });

    expect(leadEvalVerdictOf({ expected: scenarioOf({ id: 'small' }).expected, outcome })).toEqual([
      'the agent is not light',
    ]);
  });

  it('flags a plain answer when a plan is expected', () => {
    const outcome = leadEvalOutcomeOf({ reply: 'I will think about it.' });

    expect(
      leadEvalVerdictOf({ expected: scenarioOf({ id: 'ordered' }).expected, outcome }).length,
    ).toBeGreaterThan(0);
  });

  it('flags a crew for one area', () => {
    const outcome = leadEvalOutcomeOf({
      reply: `<<auto>>${JSON.stringify({
        action: 'delegate',
        requestId: 'r1',
        children: [
          { role: 'planner', title: 'Plan', task: 't', reason: 'r' },
          { role: 'implementer', title: 'Build', task: 't', reason: 'r' },
        ],
      })}<</auto>>`,
    });

    expect(leadEvalVerdictOf({ expected: scenarioOf({ id: 'area' }).expected, outcome })).toEqual(
      expect.arrayContaining(['agent count 2 is outside 1 to 1']),
    );
  });
});

describe('the prompt a scenario is replayed through', () => {
  it.each(LEAD_EVAL_SCENARIOS)(
    '$id: the real prompt and the user ask reach the Lead',
    (scenario) => {
      const prompt = leadEvalPromptOf({ scenario });

      expect(prompt.system).toContain('You are the Lead');
      expect(prompt.system).toContain('HOW TO DECIDE');
      expect(prompt.message).toContain(scenario.ask);
      expect(prompt.message).toContain('MOUNTS: m1 (ledger-core');
    },
  );
});
