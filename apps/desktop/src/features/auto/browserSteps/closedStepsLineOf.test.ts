import { describe, expect, it } from 'vitest';
import { browserStepsOf } from '../testing/browserStepFixtures';
import { closedStepsLineOf } from './closedStepsLineOf';

const MINUTE = 60_000;

const CLICK = { what: 'click', label: 'Edit' } as const;
const TYPE = { what: 'type', label: 'Title', characters: 3, lines: 1 } as const;
const SAVE = { what: 'click', label: 'Save', isSave: true } as const;
const LAST = { startedAt: 3 * MINUTE - 1000, at: 3 * MINUTE } as const;

const lineOf = (steps: Parameters<typeof browserStepsOf>[0]): string =>
  closedStepsLineOf({ steps: browserStepsOf(steps) });

describe('the closed line of the steps', () => {
  it('says the save it pressed', () => {
    expect(lineOf([...Array(12).fill(CLICK), TYPE, { ...SAVE, ...LAST }])).toBe(
      '14 steps on acme.test, pressed Save',
    );
  });

  it('says when it typed and saved nothing', () => {
    expect(lineOf([CLICK, { ...TYPE, ...LAST }])).toBe('2 steps on acme.test, no save pressed');
    expect(lineOf([TYPE, { ...SAVE, outcome: 'refused', ...LAST }])).toBe(
      '2 steps on acme.test, no save pressed',
    );
  });

  it('says nothing of a save when it only read', () => {
    expect(lineOf([{ what: 'open' }, { what: 'read' }, { what: 'read', ...LAST }])).toBe(
      '2 steps on acme.test',
    );
  });

  it('counts what failed', () => {
    expect(lineOf([CLICK, { ...CLICK, outcome: 'failed', reason: 'gone', ...LAST }])).toBe(
      '2 steps on acme.test, 1 failed',
    );
  });

  it('says one step', () => {
    expect(lineOf([{ ...CLICK, startedAt: 0, at: 4000 }])).toBe('1 step on acme.test');
  });

  it('counts the sites and the saves when there is more than one', () => {
    expect(
      lineOf([SAVE, { ...SAVE, label: 'Publish', site: 'https://northwind.test', at: 3 * MINUTE }]),
    ).toBe('2 steps on 2 sites, pressed Save and 1 more');
  });

  it('says when a save got no answer', () => {
    expect(lineOf([TYPE, { ...SAVE, outcome: 'failed', reason: 'noAnswer' }])).toBe(
      '2 steps on acme.test, pressed Save with no answer',
    );
  });

  it('says no save when the page was slow before the press', () => {
    expect(lineOf([TYPE, { ...SAVE, outcome: 'failed', reason: 'slow' }])).toBe(
      '2 steps on acme.test, no save pressed, 1 failed',
    );
  });

  it('asks for no save after a search', () => {
    const search = { what: 'type', label: 'Search', characters: 5, lines: 1 } as const;

    expect(lineOf([search, { what: 'enter', label: 'Search' }])).toBe('2 steps on acme.test');
  });
});
