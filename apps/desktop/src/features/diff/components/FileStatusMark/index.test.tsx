// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { FileStatusMark } from '.';

afterEach(cleanup);

describe('FileStatusMark', () => {
  it.each([
    ['added', 'Added', 'text-success'],
    ['deleted', 'Deleted', 'text-danger'],
    ['modified', 'Modified', 'text-muted-foreground'],
    ['renamed', 'Renamed', 'text-merged'],
  ] as const)('draws %s as one icon in one box with its tone', (status, word, tone) => {
    render(<FileStatusMark status={status} />);
    const mark = screen.getByRole('img', { name: word });

    expect(mark.querySelectorAll('svg')).toHaveLength(1);
    expect(mark.className.split(' ')).toEqual(expect.arrayContaining(['w-3', tone]));
  });

  it('tells the four kinds apart by the drawing alone', () => {
    const drawings = (['added', 'deleted', 'modified', 'renamed'] as const).map((status) => {
      const { container, unmount } = render(<FileStatusMark status={status} />);
      const drawing = container.querySelector('svg')?.innerHTML;
      unmount();
      return drawing;
    });

    expect(new Set(drawings).size).toBe(4);
  });

  it('keeps warning for what needs you and info for what runs, never for a file status', () => {
    for (const status of ['added', 'deleted', 'modified', 'renamed'] as const) {
      const { container, unmount } = render(<FileStatusMark status={status} />);

      expect(container.innerHTML).not.toMatch(/text-(?:warning|info)/);
      unmount();
    }
  });

  it('keeps the box and drops the pencil where a list hides modified files', () => {
    render(<FileStatusMark status="modified" isModifiedHidden />);

    expect(screen.getByLabelText('Modified').querySelector('svg')).toBeNull();
  });
});
