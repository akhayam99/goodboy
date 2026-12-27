// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { deriveSuggestions } from './index';

describe('deriveSuggestions', () => {
  it('splits an italian binary choice into two options', () => {
    expect(deriveSuggestions('Vuoi che usi OAuth o JWT?')).toEqual(['OAuth', 'JWT']);
  });

  it('splits an english "X or Y" choice', () => {
    expect(deriveSuggestions('Use Postgres or MySQL?')).toEqual(['Postgres', 'MySQL']);
  });

  it('handles the "oppure" separator', () => {
    expect(deriveSuggestions('Lo mettiamo in core oppure db?')).toEqual(['core', 'db']);
  });

  it('returns english yes/no for an english yes-no phrasing', () => {
    expect(deriveSuggestions('Should I proceed with the refactor?')).toEqual(['yes', 'no']);
  });

  it('does not treat an italian opener as a yes-no trigger anymore', () => {
    expect(deriveSuggestions('Devo procedere con il refactor?')).toEqual([]);
  });

  it('returns nothing for an open-ended question', () => {
    expect(deriveSuggestions('Come strutturiamo il modulo di auth?')).toEqual([]);
  });

  it.each([
    'Does a tenant see its limit before it is reached, or only after?',
    'Do I add it with two decimals like the others, or leave this merchant out?',
    'Do we keep the logs for 30 days or 90?',
    'Should the warning go out by email, in the dashboard, or both?',
    'Lascio le righe vecchie o le cancello?',
  ])('guesses no answer from a choice that is not two plain words: %s', (text) => {
    expect(deriveSuggestions(text)).toEqual([]);
  });

  it('returns nothing for empty input', () => {
    expect(deriveSuggestions('   ')).toEqual([]);
  });
});
