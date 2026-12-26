// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { STORAGE_KEYS } from '../../../../../shared/lib/storage-keys';
import { switchMaterial } from '../../../../../shared/lib/material';
import { GlassPreferenceField } from '.';

beforeEach(() => {
  localStorage.clear();
  switchMaterial({ to: 'solid' });
});

afterEach(() => {
  cleanup();
  switchMaterial({ to: 'solid' });
});

describe('GlassPreferenceField', () => {
  it('turns glass on and off from one switch and remembers it', () => {
    render(<GlassPreferenceField />);
    const toggle = screen.getByRole('switch', { name: 'Glass' });
    expect(toggle.getAttribute('aria-checked')).toBe('false');

    fireEvent.click(toggle);

    expect(toggle.getAttribute('aria-checked')).toBe('true');
    expect(document.documentElement.getAttribute('data-material')).toBe('glass');
    expect(localStorage.getItem(STORAGE_KEYS.material)).toBe('glass');

    fireEvent.click(screen.getByRole('button', { name: 'Reset Glass to default' }));

    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(document.documentElement.getAttribute('data-material')).toBeNull();
  });
});
