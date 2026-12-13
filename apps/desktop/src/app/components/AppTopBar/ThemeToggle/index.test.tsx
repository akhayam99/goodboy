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
  it('switches a dark window to light and shows the switch off', () => {
    render(<ThemeToggle />);
    const toggle = screen.getByRole('switch', { name: 'Dark theme' });
    expect(toggle.getAttribute('aria-checked')).toBe('true');

    fireEvent.click(toggle);

    expect(getAppliedTheme()).toBe('light');
    expect(screen.getByRole('switch', { name: 'Dark theme' }).getAttribute('aria-checked')).toBe(
      'false',
    );
  });

  it('switches a light window back to dark', () => {
    act(() => switchTheme({ to: 'light' }));
    render(<ThemeToggle />);

    fireEvent.click(screen.getByRole('switch', { name: 'Dark theme' }));

    expect(getAppliedTheme()).toBe('dark');
  });
});
