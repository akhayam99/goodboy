// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { SettingRowFocusContext } from '../../../features/settings/settingRowFocusContext';
import { DetailsSection } from './DetailsSection';

const scrollIntoView = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: scrollIntoView,
  });
});

afterEach(() => {
  vi.useRealTimers();
  scrollIntoView.mockClear();
  cleanup();
});

describe('DetailsSection', () => {
  it('scrolls to, highlights and clears the row focus for its anchor', () => {
    const onShown = vi.fn();
    render(
      <SettingRowFocusContext value={{ row: 'workspace-name', onShown }}>
        <DetailsSection label="Name" anchor="workspace-name">
          <input aria-label="Workspace name" />
        </DetailsSection>
      </SettingRowFocusContext>,
    );
    const section = screen.getByLabelText('Workspace name').closest('section');
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
    expect(onShown).toHaveBeenCalledTimes(1);
    expect(section?.hasAttribute('data-highlighted')).toBe(true);
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(section?.hasAttribute('data-highlighted')).toBe(false);
  });

  it('ignores a focus aimed at another row', () => {
    const onShown = vi.fn();
    render(
      <SettingRowFocusContext value={{ row: 'theme', onShown }}>
        <DetailsSection label="Name" anchor="workspace-name">
          <input aria-label="Workspace name" />
        </DetailsSection>
      </SettingRowFocusContext>,
    );
    expect(scrollIntoView).not.toHaveBeenCalled();
    expect(onShown).not.toHaveBeenCalled();
  });
});
