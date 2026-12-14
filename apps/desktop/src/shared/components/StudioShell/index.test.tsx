// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { Settings } from '@goodboy/ui/icons';
import { findGlyph } from '@goodboy/ui/icons/testing/findGlyph';
import { PaneShell } from '@goodboy/ui';
import { StudioShell } from './index';

afterEach(cleanup);

const defaults = {
  icon: Settings,
  title: 'Test Studio',
  subtitle: 'acme',
  closeLabel: 'close test studio',
  onClose: vi.fn(),
};

describe('StudioShell variant rendering', () => {
  it('defaults to fullscreen, which fills the app shell studio slot', () => {
    const { container } = render(<StudioShell {...defaults}>{() => <p>body</p>}</StudioShell>);
    const shell = container.firstElementChild as HTMLElement;
    expect(shell.className).toContain('h-full');
    expect(shell.className).not.toContain('fixed');
    expect(shell.className).not.toContain('top-9');
    expect(shell.hasAttribute('data-studio-overlay')).toBe(true);
  });

  it('variant="slot" applies relative positioning, no fixed/z-studio', () => {
    const { container } = render(
      <StudioShell {...defaults} variant="slot">
        {() => <p>body</p>}
      </StudioShell>,
    );
    const shell = container.firstElementChild as HTMLElement;
    expect(shell.className).toContain('relative');
    expect(shell.className).not.toContain('fixed');
    expect(shell.className).not.toContain('z-studio');
  });
});

describe('StudioShell header', () => {
  it('draws no title, icon or subtitle of its own: the page h1 is the one title', () => {
    render(<StudioShell {...defaults}>{() => <p>body</p>}</StudioShell>);
    expect(screen.queryByText('Test Studio')).toBeNull();
    expect(screen.queryByText('acme')).toBeNull();
    expect(findGlyph({ root: document, icon: Settings })).toBeNull();
  });

  it('moves Close into the page header when the body draws one', () => {
    render(
      <StudioShell {...defaults}>
        {() => (
          <PaneShell title="Test Studio">
            <p>body</p>
          </PaneShell>
        )}
      </StudioShell>,
    );
    const header = document.querySelector('[data-slot="pane-header"]');
    expect(header?.contains(screen.getByRole('button', { name: 'close test studio' }))).toBe(true);
    expect(document.querySelector('[data-studio-band]')).toBeNull();
  });

  it('puts the header accessory beside Close in the page header, with no band above', () => {
    render(
      <StudioShell {...defaults} headerAccessory={<a href="#sponsor">Sponsor</a>}>
        {() => (
          <PaneShell title="Test Studio">
            <p>body</p>
          </PaneShell>
        )}
      </StudioShell>,
    );
    const row = document.querySelector('[data-slot="pane-title-row"]');
    expect(row?.contains(screen.getByRole('link', { name: 'Sponsor' }))).toBe(true);
    expect(row?.contains(screen.getByRole('button', { name: 'close test studio' }))).toBe(true);
    expect(document.querySelector('[data-studio-band]')).toBeNull();
  });

  it('keeps the header accessory in the band when the body draws no page header', () => {
    render(
      <StudioShell {...defaults} headerAccessory={<a href="#sponsor">Sponsor</a>}>
        {() => <p>body</p>}
      </StudioShell>,
    );
    const band = document.querySelector('[data-studio-band]');
    expect(band?.contains(screen.getByRole('link', { name: 'Sponsor' }))).toBe(true);
  });

  it('renders close button with correct aria-label', () => {
    render(<StudioShell {...defaults}>{() => <p>body</p>}</StudioShell>);
    expect(screen.getByRole('button', { name: 'close test studio' })).toBeDefined();
  });
});

describe('StudioShell close behavior', () => {
  it('clicking Close triggers onClose after animation delay', () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    render(
      <StudioShell {...defaults} onClose={onClose}>
        {() => <p>body</p>}
      </StudioShell>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'close test studio' }));
    expect(onClose).not.toHaveBeenCalled();
    vi.advanceTimersByTime(300);
    expect(onClose).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });

  it('Escape triggers onClose after animation delay', () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    render(
      <StudioShell {...defaults} onClose={onClose}>
        {() => <p>body</p>}
      </StudioShell>,
    );
    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
    vi.advanceTimersByTime(300);
    expect(onClose).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });

  it('passes requestClose to children render prop', () => {
    vi.useFakeTimers();
    const onClose = vi.fn();
    render(
      <StudioShell {...defaults} onClose={onClose}>
        {(requestClose) => (
          <button type="button" onClick={requestClose}>
            inner close
          </button>
        )}
      </StudioShell>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'inner close' }));
    vi.advanceTimersByTime(300);
    expect(onClose).toHaveBeenCalledOnce();
    vi.useRealTimers();
  });
});

describe('StudioShell animation classes', () => {
  it('applies studio-in animation on mount', () => {
    const { container } = render(<StudioShell {...defaults}>{() => <p>body</p>}</StudioShell>);
    const shell = container.firstElementChild as HTMLElement;
    expect(shell.className).toContain('animate-studio-in');
    expect(shell.className).not.toContain('animate-studio-out');
  });

  it('applies studio-out animation when closing', () => {
    const { container } = render(<StudioShell {...defaults}>{() => <p>body</p>}</StudioShell>);
    fireEvent.click(screen.getByRole('button', { name: 'close test studio' }));
    const shell = container.firstElementChild as HTMLElement;
    expect(shell.className).toContain('animate-studio-out');
    expect(shell.className).not.toContain('animate-studio-in');
  });
});

describe('StudioShell band', () => {
  it('keeps a band with Close alone when the body draws no page header', () => {
    render(
      <StudioShell icon={Settings} title="Changelog" closeLabel="close" onClose={() => undefined}>
        {() => <p>body</p>}
      </StudioShell>,
    );
    const header = screen.getByRole('banner', { name: 'Changelog' });
    const buttons = within(header).getAllByRole('button');
    expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual(['close']);
  });
});

describe('StudioShell close label', () => {
  it('builds the close name from the title, so a rename moves it', () => {
    render(
      <StudioShell icon={Settings} title="Tasks" onClose={() => undefined}>
        {() => <p>body</p>}
      </StudioShell>,
    );
    screen.getByRole('button', { name: 'Close tasks' });
  });

  it('keeps an explicit close label', () => {
    render(
      <StudioShell
        icon={Settings}
        title="Settings"
        closeLabel="Back to app"
        onClose={() => undefined}
      >
        {() => <p>body</p>}
      </StudioShell>,
    );
    screen.getByRole('button', { name: 'Back to app' });
  });
});
