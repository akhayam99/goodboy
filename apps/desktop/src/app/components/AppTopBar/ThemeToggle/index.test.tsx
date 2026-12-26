// @vitest-environment happy-dom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getAppliedTheme, switchTheme } from '../../../../shared/lib/theme';
import { ThemeToggle } from '.';

beforeEach(() => {
  localStorage.clear();
  act(() => switchTheme({ to: 'dark' }));
});

afterEach(() => {
  cleanup();
});

describe('the theme toggle in the top bar', () => {
  it('switches a dark window to light and names the way back', () => {
    render(<ThemeToggle />);

    fireEvent.click(screen.getByRole('button', { name: 'Switch to light theme' }));

    expect(getAppliedTheme()).toBe('light');
    expect(screen.queryByRole('button', { name: 'Switch to dark theme' })).not.toBeNull();
  });

  it('switches a light window back to dark', () => {
    act(() => switchTheme({ to: 'light' }));
    render(<ThemeToggle />);

    fireEvent.click(screen.getByRole('button', { name: 'Switch to dark theme' }));

    expect(getAppliedTheme()).toBe('dark');
  });
});
