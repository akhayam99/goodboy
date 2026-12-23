import { describe, expect, it } from 'vitest';
import { issueStartStep } from './issueStartStep';
import type { PlanInputStep } from './plan';

const KEPT: ReadonlyArray<PlanInputStep> = [
  { commandId: 'session.start', args: { goal: 'fix the retries that ACME-12 broke' } },
  { commandId: 'session.start', args: { goal: 'sistemare i retry' } },
  { commandId: 'session.start', args: { goal: 'ACME-12 and ACME-13' } },
  { commandId: 'session.start', args: { goal: 'ACME-12', workflow: { spoken: 'feature' } } },
  { commandId: 'session.create', args: { project: { spoken: 'payments-api' } } },
  {
    commandId: 'session.create',
    args: { project: { spoken: 'payments-api' }, goal: 'ACME-12' },
  },
  { commandId: 'session.rename', args: { title: 'ACME-12' } },
];

describe('a start that names only an issue', () => {
  it.each([
    'ACME-12',
    'il task ACME-12',
    'il task che su linear è ACME-12',
    'the Linear issue ACME-12',
  ])('starts from the issue when the goal is "%s"', (goal) => {
    expect(issueStartStep({ step: { commandId: 'session.start', args: { goal } } })).toEqual({
      commandId: 'record.launch',
      args: { record: { spoken: 'ACME-12' } },
    });
  });

  it('starts from the issue when a new session names the key where the project goes', () => {
    expect(
      issueStartStep({
        step: { commandId: 'session.create', args: { project: { spoken: 'ACME-12' } } },
      }),
    ).toEqual({ commandId: 'record.launch', args: { record: { spoken: 'ACME-12' } } });
  });

  it('keeps the project that was said and the condition of the step', () => {
    expect(
      issueStartStep({
        step: {
          commandId: 'session.start',
          args: { project: { spoken: 'payments-api' }, goal: 'ACME-12' },
          onlyIf: { index: 0, outcome: 'ok' },
        },
      }),
    ).toEqual({
      commandId: 'record.launch',
      args: { record: { spoken: 'ACME-12' }, project: { spoken: 'payments-api' } },
      onlyIf: { index: 0, outcome: 'ok' },
    });
  });

  it('starts from the issue when a new session names only the key and no project', () => {
    expect(
      issueStartStep({
        step: { commandId: 'session.create', args: { goal: 'il task ACME-12' } },
        text: 'nuova sessione con il task ACME-12',
      }),
    ).toEqual({ commandId: 'record.launch', args: { record: { spoken: 'ACME-12' } } });
  });

  it.each([
    'prepara una sessione per ACME-12 senza partire',
    'crea una sessione per ACME-12 ma non avviarla',
    'set up a session for ACME-12 without starting it',
    'make a session for ACME-12, don’t start it',
  ])('never turns "%s" into a start', (text) => {
    const byProject: PlanInputStep = {
      commandId: 'session.create',
      args: { project: { spoken: 'ACME-12' } },
    };
    const byGoal: PlanInputStep = { commandId: 'session.create', args: { goal: 'ACME-12' } };

    expect(issueStartStep({ step: byProject, text })).toEqual(byProject);
    expect(issueStartStep({ step: byGoal, text })).toEqual(byGoal);
  });

  it.each(KEPT)('leaves $commandId $args as it was said', (step) => {
    expect(issueStartStep({ step })).toEqual(step);
  });
});
