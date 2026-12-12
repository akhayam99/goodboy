import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { ToastProvider } from '../../../../../shared/components/Toast';
import { MOCK_SCENES } from '../../registry';
import { U24_TERMINAL_STUDIO_SCENES } from './terminal-studio';

afterEach(() => {
  cleanup();
});

describe('the terminal run menu scene', () => {
  it('registers with the mock scene registry', () => {
    expect(MOCK_SCENES['terminal-run-menu']).toBe(U24_TERMINAL_STUDIO_SCENES['terminal-run-menu']);
  });

  it('opens the Run menu with the pinned scripts, the manifest scripts and their states', async () => {
    const Scene = U24_TERMINAL_STUDIO_SCENES['terminal-run-menu'];
    render(
      <ToastProvider>
        <Scene />
      </ToastProvider>,
    );

    const menu = await screen.findByRole('dialog', { name: 'Run a script' }, { timeout: 5000 });
    const pinned = within(menu).getByRole('group', { name: 'Pinned' });
    expect(within(pinned).getAllByRole('option').length).toBe(2);
    expect(within(menu).getAllByRole('group', { name: 'package.json' })).toHaveLength(1);
  });
});
