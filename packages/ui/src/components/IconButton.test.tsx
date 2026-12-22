// @vitest-environment happy-dom

import { Trash2 } from '../icons';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { registerShortcutGlyphs } from '../shortcutGlyphs';
import { IconButton } from './IconButton';

describe('IconButton', () => {
  afterEach(cleanup);

  it('keeps the ghost variant borderless at rest even with a non-neutral tone', () => {
    const { getByRole } = render(
      <IconButton variant="ghost" tone="danger" icon={Trash2} label="Delete session" />,
    );

    const button = getByRole('button', { name: 'Delete session' });
    expect(button.className).toContain('border-transparent');
    expect(button.className).not.toMatch(/\bborder-danger\/\d+/);
  });

  it('keeps the outline variant tone border for a non-neutral tone', () => {
    const { getByRole } = render(
      <IconButton variant="outline" tone="danger" icon={Trash2} label="Delete session" />,
    );

    const button = getByRole('button', { name: 'Delete session' });
    expect(button.className).toMatch(/\bborder-danger-edge\b/);
  });

  it('reads busy and refuses a second click while its action runs', () => {
    const { getByRole } = render(<IconButton icon={Trash2} label="Refresh session" busy />);

    const button = getByRole('button', { name: 'Refresh session' });
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.hasAttribute('disabled')).toBe(false);
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(button.classList.contains('spin-border')).toBe(true);
  });

  it('keeps the icon at its size and out of flex shrink inside a fixed small button', () => {
    const { getByRole } = render(
      <IconButton icon={Trash2} label="Delete session" iconSize={14} className="size-6 shrink-0" />,
    );

    const svg = getByRole('button', { name: 'Delete session' }).querySelector('svg');
    expect(svg?.getAttribute('width')).toBe('14');
    expect(svg?.getAttribute('height')).toBe('14');
    expect(svg?.getAttribute('class')).toMatch(/\bshrink-0\b/);
  });

  it('names itself on hover and stays quiet while its tooltip is suppressed', async () => {
    const { rerender } = render(
      <IconButton icon={Trash2} label="Delete notes.txt" tooltip="Delete" />,
    );
    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Delete notes.txt' }));
    expect((await screen.findByRole('tooltip')).textContent).toBe('Delete');

    rerender(
      <IconButton icon={Trash2} label="Delete notes.txt" tooltip="Delete" isTooltipSuppressed />,
    );

    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('keeps the busy aria values over the ones a caller passes', () => {
    render(<IconButton busy aria-disabled={false} icon={Trash2} label="Delete session" />);
    const button = screen.getByRole('button', { name: 'Delete session' });

    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.getAttribute('aria-disabled')).toBe('true');
  });

  it('passes the aria values of a caller through while idle', () => {
    render(<IconButton aria-disabled={false} icon={Trash2} label="Delete session" />);

    expect(
      screen.getByRole('button', { name: 'Delete session' }).getAttribute('aria-disabled'),
    ).toBe('false');
  });

  it('draws its shortcut after the name as faint keys, never in parentheses', async () => {
    registerShortcutGlyphs({ lookup: ({ id }) => (id === 'ask.open' ? '⌘L' : '') });
    render(<IconButton icon={Trash2} label="Ask an agent" shortcut="ask.open" />);
    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Ask an agent' }));

    const tip = await screen.findByRole('tooltip');
    expect(tip.textContent).toBe('Ask an agent⌘L');
    expect(tip.querySelector('kbd')?.textContent).toBe('⌘L');
  });
});
