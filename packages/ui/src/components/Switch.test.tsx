// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Switch } from './Switch';

describe('Switch', () => {
  afterEach(cleanup);

  it('has no side padding without a label so it ends on the column edge', () => {
    render(<Switch ariaLabel="Notify" checked onChange={vi.fn()} />);

    const className = screen.getByRole('switch').className;
    expect(className).toContain('px-0');
    expect(className).not.toContain('px-2');
  });

  it('keeps side padding when it carries a label', () => {
    render(<Switch label="Notify" checked onChange={vi.fn()} />);

    expect(screen.getByRole('switch').className).toContain('px-2');
  });
});
