import { describe, expect, it } from 'vitest';
import { browserStepsOf } from '../testing/browserStepFixtures';
import { stepFoldOf } from './stepFoldOf';
import { stepRowsOf } from './stepRowsOf';

const NOW = {
  stepId: 'now',
  what: 'read',
  label: null,
  option: null,
  characters: null,
  lines: null,
  files: [],
  startedAt: 900_000,
} as const;

const CLICK = { what: 'click', label: 'Edit' } as const;
const READ = { what: 'read' } as const;
const FAILED = { ...CLICK, outcome: 'failed', reason: 'gone' } as const;

describe('the rows of a list of steps', () => {
  it('makes one row of reads in a row, and keeps reads with work between', () => {
    const steps = browserStepsOf([READ, READ, READ, CLICK, READ]);

    expect(stepRowsOf({ steps, now: null }).map((row) => row.key)).toEqual([
      'step-0',
      'step-3',
      'step-4',
    ]);
  });

  it('says on that one row what the last read found', () => {
    const steps = browserStepsOf([READ, READ, { ...READ, reason: 'nothingNew' }]);
    const [row, ...others] = stepRowsOf({ steps, now: null });

    expect(others).toEqual([]);
    expect(row).toMatchObject({ key: 'step-0', step: { stepId: 'step-2', reason: 'nothingNew' } });
    expect(
      stepRowsOf({ steps: [...steps, ...browserStepsOf([READ])], now: null })[0],
    ).toMatchObject({ step: { reason: null } });
  });

  it('never hides a read that failed behind one that went well', () => {
    const steps = browserStepsOf([READ, { ...READ, outcome: 'failed', reason: 'slow' }]);

    expect(stepRowsOf({ steps, now: null })).toHaveLength(2);
  });

  it('puts the present step last, once', () => {
    const steps = browserStepsOf([CLICK, READ]);

    expect(stepRowsOf({ steps, now: { ...NOW, what: 'click' } }).at(-1)?.kind).toBe('now');
    expect(stepRowsOf({ steps, now: NOW }).map((row) => row.kind)).toEqual(['over', 'now']);
    expect(stepRowsOf({ steps, now: { ...NOW, stepId: 'step-1' } })).toHaveLength(2);
    expect(
      stepRowsOf({ steps, now: { ...NOW, stepId: 'step-1' } }).every((row) => row.kind === 'over'),
    ).toBe(true);
  });
});

describe('the fold of a list of steps', () => {
  it('shows the last ones and counts the older ones', () => {
    const rows = stepRowsOf({ steps: browserStepsOf(Array(17).fill(CLICK)), now: null });
    const fold = stepFoldOf({ rows, shownCount: 5 });

    expect(fold.hiddenCount).toBe(12);
    expect(fold.recent.map((row) => row.key)).toEqual([
      'step-12',
      'step-13',
      'step-14',
      'step-15',
      'step-16',
    ]);
  });

  it('keeps the last failed step out of the fold and counts the others', () => {
    const rows = stepRowsOf({
      steps: browserStepsOf([CLICK, FAILED, CLICK, FAILED, ...Array(6).fill(CLICK)]),
      now: null,
    });
    const fold = stepFoldOf({ rows, shownCount: 5 });

    expect(fold.lastFailed?.key).toBe('step-3');
    expect(fold.hiddenCount).toBe(4);
    expect(fold.hiddenFailedCount).toBe(1);
  });

  it('folds an old failure when a later one shows', () => {
    const rows = stepRowsOf({
      steps: browserStepsOf([FAILED, ...Array(5).fill(CLICK), FAILED]),
      now: null,
    });

    expect(stepFoldOf({ rows, shownCount: 5 })).toMatchObject({
      lastFailed: null,
      hiddenCount: 2,
      hiddenFailedCount: 1,
    });
  });

  it('folds nothing up to the count', () => {
    const rows = stepRowsOf({ steps: browserStepsOf(Array(5).fill(CLICK)), now: null });

    expect(stepFoldOf({ rows, shownCount: 5 })).toMatchObject({ hiddenCount: 0, older: [] });
  });
});
