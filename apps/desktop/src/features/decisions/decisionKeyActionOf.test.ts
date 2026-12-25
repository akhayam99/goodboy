import { describe, expect, it } from 'vitest';
import {
  DECISION_KEYS_AFTER_MS,
  decisionKeyActionOf,
  type DecisionKeyFacts,
} from './decisionKeyActionOf';

const CHOICE: DecisionKeyFacts = {
  choiceCount: 3,
  isKeyAllowed: true,
  canAnswer: true,
  hasMark: false,
};

type PressParams = {
  readonly key: string;
  readonly decision?: DecisionKeyFacts | null;
  readonly typed?: string;
  readonly isFieldEmpty?: boolean;
  readonly inViewMs?: number | null;
  readonly hasModifier?: boolean;
};

const press = ({
  key,
  decision = CHOICE,
  typed = '',
  isFieldEmpty = true,
  inViewMs = DECISION_KEYS_AFTER_MS,
  hasModifier = false,
}: PressParams) =>
  decisionKeyActionOf({
    key,
    decision,
    typed,
    isFieldEmpty,
    inViewMs,
    hasModifier,
    isEscape: key === 'Escape',
  });

describe('decisionKeyActionOf', () => {
  it('marks a row with a number, and never sends with it', () => {
    expect(press({ key: '2' })).toEqual({ kind: 'mark', index: 1, typed: '2' });
  });

  it('gives a number that names no row to the message', () => {
    expect(press({ key: '7' })).toEqual({ kind: 'none' });
  });

  it('turns a marked number into the start of the message when typing goes on', () => {
    expect(press({ key: ' ', typed: '2' })).toEqual({ kind: 'write', text: '2 ' });
    expect(press({ key: 'x', typed: '12' })).toEqual({ kind: 'write', text: '12x' });
  });

  it('answers on Enter once the card was in view long enough', () => {
    expect(press({ key: 'Enter' })).toEqual({ kind: 'answer' });
    expect(press({ key: 'Enter', inViewMs: DECISION_KEYS_AFTER_MS - 1 })).toEqual({ kind: 'none' });
    expect(press({ key: 'Enter', inViewMs: null })).toEqual({ kind: 'none' });
  });

  it('never answers a push, a pull request, a deletion or money on Enter', () => {
    expect(press({ key: 'Enter', decision: { ...CHOICE, isKeyAllowed: false } })).toEqual({
      kind: 'none',
    });
  });

  it('does not answer a choice nobody marked', () => {
    expect(press({ key: 'Enter', decision: { ...CHOICE, canAnswer: false } })).toEqual({
      kind: 'none',
    });
  });

  it('takes the mark away on Esc, and leaves Esc alone when there is none', () => {
    expect(press({ key: 'Escape', decision: { ...CHOICE, hasMark: true } })).toEqual({
      kind: 'clear',
    });
    expect(press({ key: 'Escape' })).toEqual({ kind: 'none' });
  });

  it('leaves every key to the message once something is written', () => {
    for (const key of ['1', 'Enter', 'Escape', 'x']) {
      expect(press({ key, isFieldEmpty: false })).toEqual({ kind: 'none' });
    }
  });

  it('leaves chords alone, and does nothing without a decision', () => {
    expect(press({ key: '1', hasModifier: true })).toEqual({ kind: 'none' });
    expect(press({ key: '1', decision: null })).toEqual({ kind: 'none' });
  });
});
