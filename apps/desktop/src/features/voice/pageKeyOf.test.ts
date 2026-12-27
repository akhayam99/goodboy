import { afterEach, describe, expect, it } from 'vitest';
import type { Plan } from '../commands/plan';
import { pageKeyOf } from './pageKeyOf';

const PLAN: Plan = {
  id: 'plan-one',
  utterance: 'merge payments-api',
  language: null,
  source: 'voice',
  status: 'needs',
  screen: { sessionId: null },
  steps: [
    {
      index: 0,
      commandId: 'session.open',
      raw: {},
      status: 'needs',
      describe: null,
      resolved: null,
      picked: {},
      pending: { kind: 'confirm', text: 'Merge it?', verb: 'Merge' },
      isConfirmed: false,
      outcome: null,
      reason: null,
      undoId: null,
      inverse: null,
      seen: null,
    },
  ],
};

type EnterParams = {
  readonly markup: string;
};

const enterOn = ({ markup }: EnterParams) => {
  document.body.innerHTML = markup;
  const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true });
  document.querySelector('[data-here]')?.dispatchEvent(event);
  return pageKeyOf({ event, plan: PLAN });
};

afterEach(() => {
  document.body.innerHTML = '';
});

describe('Enter while Fido waits for a yes', () => {
  it.each([
    ['a request that has the focus', '<div tabindex="-1" data-here></div>'],
    ['the first answer of a question', '<button data-answer="1" data-here></button>'],
    ['a marked choice of a Lead', '<button data-choice-row data-here></button>'],
  ])('confirms from %s', (_name, markup) => {
    expect(enterOn({ markup })).toEqual({ kind: 'confirm', stepIndex: 0 });
  });

  it.each([
    ['a button', '<button data-here></button>'],
    ['a card of the Board', '<div role="button" data-here></div>'],
    ['a text field', '<textarea data-here></textarea>'],
  ])('stays with %s', (_name, markup) => {
    expect(enterOn({ markup })).toBeNull();
  });
});
