// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import type { FileDiff } from '@goodboy/types';
import { pressShortcut } from '../../../../__tests__/helpers/pressKey';
import { buildChangeTree } from '../../lib/changeTree';
import type { ViewedState } from '../../lib/reviewedFiles';
import { useDiffKeys } from '.';

const fileAt = (path: string): FileDiff => ({
  path,
  status: 'modified',
  additions: 1,
  deletions: 0,
  binary: false,
  hunks: [],
});

const PATHS = ['api/a.ts', 'api/b.ts', 'web/c.ts', 'web/d.ts', 'root.ts'];

type Setup = {
  readonly activePath: string | null;
  readonly viewedPaths?: ReadonlyArray<string>;
  readonly isReading?: boolean;
  readonly isReadOnly?: boolean;
};

const mount = ({ activePath, viewedPaths = [], isReading = false, isReadOnly = false }: Setup) => {
  const jumpTo = vi.fn();
  const stepTo = vi.fn();
  const onNext = vi.fn();
  const onToggle = vi.fn();
  const onFocusTree = vi.fn();
  const onFocusFilter = vi.fn();
  const tree = buildChangeTree({ files: PATHS.map(fileAt) });
  const review = {
    steps: tree.files,
    activePath,
    jumpTo,
    stepTo,
    viewed: {
      stateOf: (file: FileDiff): ViewedState =>
        viewedPaths.includes(file.path) ? 'viewed' : 'none',
      onToggle,
    },
  } satisfies Parameters<typeof useDiffKeys>[0]['review'];
  renderHook(() =>
    useDiffKeys({
      enabled: true,
      isReading,
      isReadOnly,
      review,
      onNext,
      onFocusTree,
      onFocusFilter,
    }),
  );
  return { jumpTo, stepTo, onNext, onToggle, onFocusTree, onFocusFilter };
};

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

describe('useDiffKeys', () => {
  it('marks nothing while an unchanged file covers the diff', () => {
    const { onToggle, jumpTo } = mount({ activePath: 'api/b.ts', isReading: true });

    pressShortcut({ id: 'diff.markViewed' });

    expect(onToggle).not.toHaveBeenCalled();
    expect(jumpTo).not.toHaveBeenCalled();
  });

  it('moves to the next and previous file in tree order', () => {
    const { stepTo, jumpTo } = mount({ activePath: 'api/b.ts' });
    pressShortcut({ id: 'diff.fileDown' });
    pressShortcut({ id: 'diff.fileUp' });
    expect(stepTo.mock.calls.map(([path]) => path)).toEqual(['web/c.ts', 'api/a.ts']);
    expect(jumpTo).not.toHaveBeenCalled();
  });

  it('visits every file, going down and going up', () => {
    const down = mount({ activePath: 'api/b.ts' });
    pressShortcut({ id: 'diff.fileDown' });
    expect(down.stepTo).toHaveBeenCalledWith('web/c.ts');
    cleanup();

    const up = mount({ activePath: 'root.ts' });
    pressShortcut({ id: 'diff.fileUp' });
    expect(up.stepTo).toHaveBeenCalledWith('web/d.ts');
  });

  it('starts at the first file when none is in view', () => {
    const { stepTo } = mount({ activePath: null });
    pressShortcut({ id: 'diff.fileDown' });
    expect(stepTo).toHaveBeenCalledWith('api/a.ts');
  });

  it('stays put at the last file', () => {
    const { stepTo } = mount({ activePath: 'root.ts' });
    pressShortcut({ id: 'diff.fileDown' });
    expect(stepTo).not.toHaveBeenCalled();
  });

  it('marks the file viewed and goes to the next unviewed one', () => {
    const { jumpTo, onToggle } = mount({ activePath: 'api/a.ts', viewedPaths: ['api/b.ts'] });
    pressShortcut({ id: 'diff.markViewed' });
    expect(onToggle).toHaveBeenCalledWith(expect.objectContaining({ path: 'api/a.ts' }), true);
    expect(jumpTo).toHaveBeenCalledWith('web/c.ts');
  });

  it('marks nothing on a merged or closed branch', () => {
    const { onToggle } = mount({ activePath: 'api/a.ts', isReadOnly: true });
    pressShortcut({ id: 'diff.markViewed' });
    expect(onToggle).not.toHaveBeenCalled();
  });

  it('hands N to Next', () => {
    const { onNext } = mount({ activePath: 'root.ts' });
    pressShortcut({ id: 'diff.nextUnviewed' });
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('asks for the tree focus and the filter focus', () => {
    const { onFocusTree, onFocusFilter } = mount({ activePath: null });
    pressShortcut({ id: 'diff.focusTree' });
    pressShortcut({ id: 'diff.focusFilter' });
    expect(onFocusTree).toHaveBeenCalledTimes(1);
    expect(onFocusFilter).toHaveBeenCalledTimes(1);
  });

  it('ignores the keys while typing in a field', () => {
    const { jumpTo, stepTo, onToggle, onFocusTree } = mount({ activePath: 'api/a.ts' });
    const field = document.createElement('input');
    document.body.appendChild(field);
    field.focus();
    for (const id of ['diff.fileDown', 'diff.markViewed', 'diff.focusTree'] as const) {
      pressShortcut({ id, target: field });
    }
    expect(jumpTo).not.toHaveBeenCalled();
    expect(stepTo).not.toHaveBeenCalled();
    expect(onToggle).not.toHaveBeenCalled();
    expect(onFocusTree).not.toHaveBeenCalled();
  });
});
