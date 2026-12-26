// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { always } from './always';
import type { DemoHint } from './demoHintTypes';
import { STUCK_LINE, stepLineOf } from './stepLineOf';

type HintParams = {
  readonly id: string;
  readonly working?: ReadonlyArray<string>;
};

const hintOf = ({ id, working = [] }: HintParams): DemoHint => ({
  id,
  instruction: `Press **${id}**.`,
  working: working.map((text) => ({ text, when: always })),
  limitMs: 8000,
  beat: 0,
  anchor: '#control',
  recovery: { instruction: `Open ${id} again.` },
  revealWhen: always,
  doneWhen: always,
});

const change = hintOf({ id: 'change', working: ['The Lead reads you', 'Plan 2 is written'] });
const approve = hintOf({ id: 'approve' });

const BASE = {
  held: undefined,
  acting: undefined,
  active: change,
  last: approve,
  working: undefined,
  isRecovering: false,
  isStuck: false,
} as const;

describe('the line of a step', () => {
  it('says what to press until the press', () => {
    expect(stepLineOf(BASE)).toEqual({
      kind: 'press',
      hintId: 'change',
      text: 'Press **change**.',
    });
  });

  it('says what the work does after the press', () => {
    expect(stepLineOf({ ...BASE, acting: change, working: 'The Lead reads you' })).toEqual({
      kind: 'working',
      text: 'The Lead reads you',
    });
  });

  it('keeps the instruction of a step that has no work to tell', () => {
    expect(stepLineOf({ ...BASE, active: approve, acting: approve })).toMatchObject({
      kind: 'press',
      hintId: 'approve',
    });
  });

  it('says the step is stuck once it runs past its limit', () => {
    expect(
      stepLineOf({ ...BASE, acting: change, working: 'The Lead reads you', isStuck: true }),
    ).toEqual({ kind: 'working', text: STUCK_LINE });
  });

  it('keeps the last work line until the next control is on the page', () => {
    expect(stepLineOf({ ...BASE, held: change, active: approve })).toEqual({
      kind: 'working',
      text: 'Plan 2 is written',
    });
    expect(stepLineOf({ ...BASE, active: undefined, last: change })).toEqual({
      kind: 'working',
      text: 'Plan 2 is written',
    });
  });

  it('goes straight to the next step after one with no work to tell', () => {
    expect(stepLineOf({ ...BASE, held: approve, active: change })).toMatchObject({
      kind: 'press',
      hintId: 'change',
    });
  });

  it('says how to come back when the control was closed', () => {
    expect(stepLineOf({ ...BASE, isRecovering: true })).toMatchObject({
      text: 'Open change again.',
    });
  });
});
