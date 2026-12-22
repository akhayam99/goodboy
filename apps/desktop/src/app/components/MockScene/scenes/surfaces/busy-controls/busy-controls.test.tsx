// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { BUSY_CONTROLS_SCENES } from './busy-controls';

afterEach(cleanup);

const ROW_NAMES = [
  'Button primary',
  'Button danger',
  'Button secondary',
  'Button ghost',
  'Button quiet',
  'IconButton',
  'GhostActionButton',
  'CardAction',
  'Switch',
  'Listbox',
  'MenuTriggerButton',
];

describe('the busy controls scene', () => {
  it('shows every primitive idle, busy and disabled side by side', () => {
    const Scene = BUSY_CONTROLS_SCENES['busy-controls'];
    render(<Scene />);

    for (const name of ROW_NAMES) {
      const row = screen.getByRole('region', { name });
      const controls = Array.from(row.querySelectorAll('button'));

      expect(controls).toHaveLength(3);
      const [idle, busy, disabled] = controls;
      expect(idle?.getAttribute('aria-busy')).toBeNull();
      expect(busy?.getAttribute('aria-busy')).toBe('true');
      expect(busy?.hasAttribute('disabled')).toBe(false);
      expect(disabled?.hasAttribute('disabled')).toBe(true);
    }
  });

  it('registers the dark, light and glass looks', () => {
    expect(Object.keys(BUSY_CONTROLS_SCENES)).toEqual([
      'busy-controls',
      'busy-controls-light',
      'busy-controls-glass',
    ]);
  });
});
