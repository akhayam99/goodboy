// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Hooks = {
  settings: Record<string, string>;
  saveSetting: ReturnType<typeof vi.fn>;
};

const hooks = vi.hoisted((): Hooks => ({
  settings: {},
  saveSetting: vi.fn(async () => undefined),
}));

vi.mock('../../../../store', () => ({
  useAppStore: <T,>(selector: (state: typeof hooks) => T) => selector(hooks),
}));

import { SETTING_SIDEBAR_HIDDEN } from '../../../../features/settings/settings';
import { SidebarToggle } from '.';

beforeEach(() => {
  hooks.settings = {};
  hooks.saveSetting.mockClear();
});

afterEach(cleanup);

describe('SidebarToggle', () => {
  it('hides the sidebar from a click while it is shown', () => {
    render(<SidebarToggle />);

    fireEvent.click(screen.getByRole('button', { name: 'Hide the sidebar' }));

    expect(hooks.saveSetting).toHaveBeenCalledWith(SETTING_SIDEBAR_HIDDEN, '1');
  });

  it('shows the sidebar again from a click while it is hidden', () => {
    hooks.settings = { [SETTING_SIDEBAR_HIDDEN]: '1' };
    render(<SidebarToggle />);

    fireEvent.click(screen.getByRole('button', { name: 'Show the sidebar' }));

    expect(hooks.saveSetting).toHaveBeenCalledWith(SETTING_SIDEBAR_HIDDEN, '0');
  });
});
