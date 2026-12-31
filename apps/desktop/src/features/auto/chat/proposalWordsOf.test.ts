import { describe, expect, it } from 'vitest';
import {
  LONG_BRIEF,
  ONE_BLOCK_BRIEF,
} from '../../../app/components/MockScene/scenes/surfaces/browser-start/longBriefs';
import { proposalWordsOf } from './proposalWordsOf';

type Given = Partial<Parameters<typeof proposalWordsOf>[0]>;

const wordsOf = (given: Given) =>
  proposalWordsOf({
    goal: null,
    outline: [],
    task: '',
    earlier: null,
    doneWhen: null,
    fallback: 'Scout',
    ...given,
  });

const GOAL = 'Add the top pages of last week to the description of the refunds report';

type TextParams = { readonly text: string | null };

const plainWordsOf = ({ text }: TextParams): ReadonlyArray<string> =>
  (text ?? '').split(/\s+/).filter((word) => word !== '');

describe('the words a proposal shows a person', () => {
  it('leaves a short task as it is, with nothing folded', () => {
    expect(wordsOf({ task: 'Read last week of visits.' })).toEqual({
      goal: 'Read last week of visits.',
      steps: [],
      brief: null,
    });
  });

  it('shows the goal and the outline of the Lead and folds the whole brief', () => {
    const words = wordsOf({
      goal: 'Fill the report',
      outline: ['Open the report.', 'Save it'],
      task: LONG_BRIEF,
    });

    expect(words.goal).toBe('Fill the report');
    expect(words.steps).toEqual(['Open the report', 'Save it']);
    expect(plainWordsOf({ text: words.brief })).toEqual(plainWordsOf({ text: LONG_BRIEF }));
  });

  it('reads the steps in the brief when the Lead wrote a goal and no outline', () => {
    const words = wordsOf({ goal: 'Fill the report', task: LONG_BRIEF });

    expect(words.goal).toBe('Fill the report');
    expect(words.steps).toHaveLength(5);
  });

  it.each([
    ['with its lines', LONG_BRIEF],
    ['in one paragraph', ONE_BLOCK_BRIEF],
  ])('makes a goal and five short steps of one long brief %s', (_, task) => {
    const words = wordsOf({ task });

    expect(words.goal).toBe(GOAL);
    expect(words.steps).toHaveLength(5);
    expect(words.steps[1]).toContain('acme.test/…');
    expect(words.steps.every((step) => step.length <= 101)).toBe(true);
    expect(plainWordsOf({ text: words.brief })).toEqual(plainWordsOf({ text: task }));
  });

  it('puts every step of one paragraph on a line of its own in the full brief', () => {
    const lines = (wordsOf({ task: ONE_BLOCK_BRIEF }).brief ?? '').split('\n');

    expect(lines.filter((line) => /^[1-5]\. /.test(line))).toHaveLength(5);
    expect(lines.some((line) => line.startsWith('Limits: '))).toBe(true);
  });

  it('keeps every word of a goal and an outline that are too long to show', () => {
    const goal = `Read the visits. ${'Then compare them with the week before. '.repeat(8)}`.trim();
    const step = `Open the report ${'and look at every page '.repeat(8)}`.trim();
    const words = wordsOf({ goal, outline: [step, 'Save'], task: 'Read it.' });

    expect(words.goal).toBe('Read the visits');
    expect(words.steps[0]?.endsWith('…')).toBe(true);
    expect(words.brief).toContain(step);
    expect(plainWordsOf({ text: words.brief })).toEqual(
      expect.arrayContaining([...plainWordsOf({ text: goal })]),
    );
  });

  it('folds the end of a short task that has one', () => {
    const words = wordsOf({ task: 'Read the report', doneWhen: 'every page has a number' });

    expect(words.goal).toBe('Read the report');
    expect(words.brief).toBe('Read the report\n\nDone when: every page has a number');
  });

  it('keeps every step of an outline longer than the card shows', () => {
    const outline = ['Open it', 'Read it', 'Sort it', 'Fill it', 'Check it', 'Save it'];
    const words = wordsOf({ goal: 'Fill the report', outline, task: 'Fill the report' });

    expect(words.steps).toEqual(outline);
    expect(words.brief).toContain('6. Save it');
    expect(wordsOf({ goal: 'Fill it', outline: outline.slice(0, 5), task: 'Fill it' }).brief).toBe(
      null,
    );
  });

  it('says what a continued agent does now, never the steps it did before', () => {
    const words = wordsOf({ task: 'Add the chart too', earlier: LONG_BRIEF });

    expect(words.goal).toBe('Add the chart too');
    expect(words.steps).toEqual([]);
    expect(words.brief).toContain('Before: Goal: add the top pages');
  });

  it('falls back to the name of the agent when the brief opens with its steps', () => {
    const words = wordsOf({ task: '1. Open it\n2. Save it', fallback: 'Fill the report' });

    expect(words.goal).toBe('Fill the report');
    expect(words.steps).toEqual(['Open it', 'Save it']);
  });
});
