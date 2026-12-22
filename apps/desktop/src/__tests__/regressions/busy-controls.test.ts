// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  IS_UPDATING,
  countMatches,
  grownEntries,
  nonZero,
  openingTags,
  productSources,
  readBaseline,
  writeBaseline,
  type FileCounts,
} from './scanControls';
import { failOnSlack } from './failOnSlack';
import { disabledBusyControls } from './disabledBusyControls';

const BASELINE_FILE = 'busy-controls.baseline.json';
const ASYNC_CLICK = /onClick=\{\(\) => void (?!copy\b)[A-Za-z_$][\w$.]*\(/;
const BUSY_PROP = /\b(?:disabled|isBusy|busy)\b/;
const SAME_BRANCH_TERNARY = /\?\s*(['"])([^'"\n]*)\1\s*:\s*\1\2\1/g;

type ControlParams = {
  readonly text: string;
};

const unguardedAsyncControls = ({ text }: ControlParams): number => {
  if (text.includes('usePendingAction')) {
    return 0;
  }
  return ['Button', 'IconButton']
    .flatMap((name) => openingTags({ text, name }))
    .filter((tag) => ASYNC_CLICK.test(tag) && !BUSY_PROP.test(tag)).length;
};

const measure = ({ count }: { readonly count: (params: ControlParams) => number }): FileCounts =>
  nonZero({
    counts: Object.fromEntries(productSources().map(({ path, text }) => [path, count({ text })])),
  });

const identicalBranches = ({ text }: ControlParams): number =>
  countMatches({ text, pattern: SAME_BRANCH_TERNARY });

const runRatchet = ({
  file,
  count,
  fix,
}: {
  readonly file: string;
  readonly count: (params: ControlParams) => number;
  readonly fix: string;
}): void => {
  const current = measure({ count });
  if (IS_UPDATING) {
    writeBaseline({ file, counts: current });
    return;
  }
  const baseline = readBaseline({ file });
  failOnSlack({ current, baseline });
  const grown = grownEntries({ current, baseline });
  expect(grown, `${fix}\n${grown.join('\n')}`).toEqual([]);
};

describe('a control that starts async work says when it is busy', () => {
  it('counts an async click with no disabled or busy state and ignores a guarded one', () => {
    const bare = '<Button onClick={() => void save()}>Save</Button>';
    const busy = '<Button isBusy={isSaving} onClick={() => void save()}>Save</Button>';
    const disabled = '<IconButton disabled={isSaving} onClick={() => void save()} />';
    const pending = `usePendingAction ${bare}`;
    expect(unguardedAsyncControls({ text: bare })).toBe(1);
    expect(unguardedAsyncControls({ text: busy })).toBe(0);
    expect(unguardedAsyncControls({ text: disabled })).toBe(0);
    expect(unguardedAsyncControls({ text: pending })).toBe(0);
  });

  it('adds no unguarded async control beyond the baseline', () => {
    runRatchet({
      file: BASELINE_FILE,
      count: unguardedAsyncControls,
      fix: 'Give the control isBusy (busy on IconButton) or disabled with a tooltip that says why ("Wait for the turn to finish"), or run it through usePendingAction.',
    });
  });
});

describe('a ternary picks between two different values', () => {
  it('counts a ternary whose branches are the same string', () => {
    expect(identicalBranches({ text: "x ? 'a' : 'a'" })).toBe(1);
    expect(identicalBranches({ text: "x ? 'a' : 'b'" })).toBe(0);
  });

  it('adds no identical-branch ternary beyond the baseline', () => {
    runRatchet({
      file: 'identical-ternary.baseline.json',
      count: identicalBranches,
      fix: 'Drop the ternary or give each branch its own value.',
    });
  });
});

describe('a disabled that reads a busy fact is not an answer', () => {
  const lone = '<Button disabled={isSaving} onClick={() => void save()}>Save</Button>';
  const marked = '<Button isBusy={isSaving} onClick={() => void save()}>Save</Button>';
  const icon = '<IconButton disabled={isRunning} onClick={() => void stop()} />';
  const group = `<div>
    <Button isBusy={pressedKey === 'drop'} disabled={isBusy} onClick={() => void drop()}>Drop</Button>
    <Button disabled={isBusy} onClick={() => void approve()}>Approve</Button>
  </div>`;
  const leaves = '<Button disabled={isSaving} onClick={onCancel}>Cancel</Button>';
  const declaredVoid = `type Props = { readonly onPick: () => void };
  const x = <Button disabled={isLinking} onClick={onPick}>Pick</Button>;`;

  it('flags a control that greys itself on a busy fact', () => {
    expect(disabledBusyControls({ text: lone })).toHaveLength(1);
    expect(disabledBusyControls({ text: icon })).toHaveLength(1);
  });

  it('accepts isBusy, a sibling that carries it, a leave button and a sync callback', () => {
    expect(disabledBusyControls({ text: marked })).toHaveLength(0);
    expect(disabledBusyControls({ text: group })).toHaveLength(0);
    expect(disabledBusyControls({ text: leaves })).toHaveLength(0);
    expect(disabledBusyControls({ text: declaredVoid })).toHaveLength(0);
  });

  it('has no control left that greys itself on a busy fact', () => {
    const found = productSources().flatMap(({ path, text }) =>
      disabledBusyControls({ text }).map((line) => `${path}:${line}`),
    );
    expect(
      found,
      'Give the pressed control isBusy (busy on IconButton) and a busyLabel when the wait is long. In a group only the pressed control is busy; the others stay disabled.',
    ).toEqual([]);
  });
});
