// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Moon, Sun } from '../icons';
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

  it('shows the on icon in the thumb when checked and the off icon when not', () => {
    const icons = { on: Moon, off: Sun };
    const { rerender } = render(
      <Switch ariaLabel="Dark theme" checked icons={icons} onChange={vi.fn()} />,
    );
    const shownIndexOf = () => {
      const glyphs = [...document.querySelectorAll('[data-switch-thumb] [data-switch-glyph]')];
      return glyphs.findIndex((glyph) => glyph.hasAttribute('data-shown'));
    };

    expect(shownIndexOf()).toBe(1);

    rerender(<Switch ariaLabel="Dark theme" checked={false} icons={icons} onChange={vi.fn()} />);

    expect(shownIndexOf()).toBe(0);
  });

  it('names its setting in a tooltip on hover', async () => {
    render(<Switch ariaLabel="Dark theme" tooltip="Dark theme" checked onChange={vi.fn()} />);

    fireEvent.mouseEnter(screen.getByRole('switch', { name: 'Dark theme' }));

    expect((await screen.findByRole('tooltip')).textContent).toBe('Dark theme');
  });
});
