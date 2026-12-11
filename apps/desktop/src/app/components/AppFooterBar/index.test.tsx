import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { AppFooterBar } from './index';
import { ToolbarPortal } from './FooterTools/ToolbarPortal';
import { ToolbarSlotContext } from './FooterTools/toolbarSlotContext';

afterEach(cleanup);

const Harness = () => {
  const [element, setElement] = useState<HTMLElement | null>(null);
  return (
    <ToolbarSlotContext.Provider value={{ element }}>
      <AppFooterBar onToolbarSlot={setElement} />
      <ToolbarPortal>
        <button type="button">Terminal</button>
      </ToolbarPortal>
    </ToolbarSlotContext.Provider>
  );
};

describe('AppFooterBar', () => {
  it('draws the tools sent through the portal inside the footer bar', () => {
    const { container } = render(<Harness />);
    const footer = container.querySelector('[data-footer-bar]');
    const slot = container.querySelector('[data-footer-tools]');

    expect(footer?.contains(slot ?? null)).toBe(true);
    expect(slot?.contains(screen.getByRole('button', { name: 'Terminal' }))).toBe(true);
  });

  it('holds nothing but the tools slot', () => {
    const { container } = render(<Harness />);
    const footer = container.querySelector('[data-footer-bar]');

    expect(footer?.children).toHaveLength(1);
    expect(footer?.firstElementChild?.getAttribute('data-footer-tools')).toBe('');
  });
});
