import { describe, expect, it } from 'vitest';
import { composeFailoverKickoff } from './composeFailoverKickoff';
import {
  failoverCauseOf,
  failoverClassOf,
  failoverVerdictOf,
  MAX_MODEL_REFUSAL_MOVES,
  MAX_PROVIDER_MOVES,
} from './failover';

describe('failoverClassOf', () => {
  it('takes the provider failure classes', () => {
    expect(failoverClassOf({ failure: 'authentication' })).toBe('authentication');
    expect(failoverClassOf({ failure: 'usage_limit' })).toBe('usage_limit');
    expect(failoverClassOf({ failure: 'rate_limit' })).toBe('rate_limit');
    expect(failoverClassOf({ failure: 'unreachable' })).toBe('unreachable');
  });

  it('leaves work failures and unknown words alone', () => {
    expect(failoverClassOf({ failure: 'model_not_available' })).toBeNull();
    expect(failoverClassOf({ failure: 'process_error' })).toBeNull();
    expect(failoverClassOf({ failure: 'tests failed' })).toBeNull();
    expect(failoverClassOf({ failure: null })).toBeNull();
    expect(failoverClassOf({ failure: undefined })).toBeNull();
  });
});

describe('failoverVerdictOf', () => {
  it('moves while the delegation has moves left and nothing is locked', () => {
    expect(failoverVerdictOf({ isLocked: false, moves: 0 })).toBe('move');
    expect(failoverVerdictOf({ isLocked: false, moves: MAX_PROVIDER_MOVES - 1 })).toBe('move');
  });

  it('holds for the user when the provider is locked', () => {
    expect(failoverVerdictOf({ isLocked: true, moves: 0 })).toBe('hold');
  });

  it('holds for the user once the cap is reached', () => {
    expect(MAX_PROVIDER_MOVES).toBe(2);
    expect(failoverVerdictOf({ isLocked: false, moves: MAX_PROVIDER_MOVES })).toBe('hold');
  });
});

describe('composeFailoverKickoff', () => {
  it('says the stop was not about the work, then hands over the brief and the tail', () => {
    const text = composeFailoverKickoff({
      failure: 'authentication',
      brief: 'Add the export to ledger-core.',
      tail: 'Wrote the parser.',
    });
    expect(text).toContain('its sign-in ended');
    expect(text).toContain('not about your work');
    expect(text).toContain('do not start over');
    expect(text).toContain('Add the export to ledger-core.');
    expect(text).toContain('**Where you stopped** Wrote the parser.');
  });

  it('leaves the tail out when there is none', () => {
    const text = composeFailoverKickoff({ failure: 'usage_limit', brief: 'Brief.', tail: null });
    expect(text).toContain('it ran out of quota');
    expect(text).not.toContain('Where you stopped');
  });

  it('carries the question, the answer and the report of a helper that had resumed', () => {
    const text = composeFailoverKickoff({
      failure: 'rate_limit',
      brief: 'Brief.',
      tail: null,
      answered: {
        question: 'Which table?',
        answer: 'The invoices table.',
        report: 'Read the schema.',
      },
    });
    expect(text).toContain('**You asked** Which table?');
    expect(text).toContain('**The answer you got** The invoices table.');
    expect(text).toContain('Read the schema.');
  });
});

describe('failoverCauseOf', () => {
  it('adds the model refusal to the provider classes', () => {
    expect(failoverCauseOf({ failure: 'model_not_available' })).toBe('model_not_available');
    expect(failoverCauseOf({ failure: 'usage_limit' })).toBe('usage_limit');
    expect(failoverCauseOf({ failure: 'process_error' })).toBeNull();
  });
});

describe('failoverVerdictOf for a model refusal', () => {
  it('moves once and holds from the second', () => {
    expect(MAX_MODEL_REFUSAL_MOVES).toBe(1);
    expect(failoverVerdictOf({ isLocked: false, moves: 0, cause: 'model_not_available' })).toBe(
      'move',
    );
    expect(failoverVerdictOf({ isLocked: false, moves: 1, cause: 'model_not_available' })).toBe(
      'hold',
    );
    expect(failoverVerdictOf({ isLocked: false, moves: 1, cause: 'usage_limit' })).toBe('move');
  });
});
