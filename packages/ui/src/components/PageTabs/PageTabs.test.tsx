// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useState } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { PageTabs, type PageTabOption } from './index';

const OPTIONS: ReadonlyArray<PageTabOption> = [
  { value: 'overview', label: 'Overview' },
  { value: 'comments', label: 'Comments', badge: 9 },
  { value: 'checks', label: 'Checks', disabled: true },
  { value: 'changes', label: 'Changes' },
];

const WIDTH_OF_LABEL = 10;

const stubGeometry = () => {
  Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
    configurable: true,
    get(this: HTMLElement) {
      return this.getAttribute('role') === 'tab'
        ? 40 + (this.textContent ?? '').length * WIDTH_OF_LABEL
        : 0;
    },
  });
  Object.defineProperty(HTMLElement.prototype, 'offsetLeft', {
    configurable: true,
    get(this: HTMLElement) {
      if (this.getAttribute('role') !== 'tab') {
        return 0;
      }
      const tabs = Array.from(
        this.closest('[role="tablist"]')?.querySelectorAll<HTMLElement>('[role="tab"]') ?? [],
      );
      const index = tabs.indexOf(this);
      return tabs.slice(0, index).reduce((sum, tab) => sum + tab.offsetWidth + 4, 0);
    },
  });
  Object.defineProperty(HTMLElement.prototype, 'scrollWidth', {
    configurable: true,
    get(this: HTMLElement) {
      return this.hasAttribute('data-tab-label') && (this.textContent ?? '').length > 20 ? 260 : 0;
    },
  });
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    get(this: HTMLElement) {
      return this.hasAttribute('data-tab-label') ? 200 : 0;
    },
  });
};

const stubMotion = ({ isReduced }: { readonly isReduced: boolean }) => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockReturnValue({
      matches: isReduced,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  );
};

const fillOf = () => document.querySelector<HTMLElement>('[data-slot="page-tabs-fill"]');

beforeEach(() => {
  stubGeometry();
  stubMotion({ isReduced: false });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  for (const key of ['offsetWidth', 'offsetLeft', 'scrollWidth', 'clientWidth']) {
    Reflect.deleteProperty(HTMLElement.prototype, key);
  }
});

type HarnessProps = {
  readonly initial: string;
  readonly options?: ReadonlyArray<PageTabOption>;
};

const Harness = ({ initial, options = OPTIONS }: HarnessProps) => {
  const [value, setValue] = useState(initial);
  return <PageTabs ariaLabel="Pages" options={options} value={value} onChange={setValue} />;
};

describe('PageTabs', () => {
  it('draws a tablist of tabs with the count beside the label and no line', () => {
    render(<Harness initial="overview" />);

    expect(screen.getByRole('tablist', { name: 'Pages' })).toBeTruthy();
    expect(screen.getAllByRole('tab')).toHaveLength(4);
    expect(screen.getByRole('tab', { name: /Comments/ }).textContent).toBe('Comments9');
    expect(document.querySelector('[class*="after:"]')).toBeNull();
    expect(document.querySelector('[class*="shadow"]')).toBeNull();
  });

  it('keeps one tab stop on the selected tab', () => {
    render(<Harness initial="comments" />);

    expect(screen.getByRole('tab', { name: /Comments/ }).getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(screen.getByRole('tab', { name: /Comments/ }).getAttribute('tabindex')).toBe('0');
    expect(screen.getByRole('tab', { name: 'Overview' }).getAttribute('tabindex')).toBe('-1');
  });

  it('selects and focuses with Left, Right, Home and End and skips a disabled tab', () => {
    render(<Harness initial="comments" />);

    fireEvent.keyDown(screen.getByRole('tab', { name: /Comments/ }), { key: 'ArrowRight' });
    expect(screen.getByRole('tab', { name: 'Changes' }).getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Changes' }));

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Changes' }), { key: 'ArrowLeft' });
    expect(screen.getByRole('tab', { name: /Comments/ }).getAttribute('aria-selected')).toBe(
      'true',
    );

    fireEvent.keyDown(screen.getByRole('tab', { name: /Comments/ }), { key: 'End' });
    expect(screen.getByRole('tab', { name: 'Changes' }).getAttribute('aria-selected')).toBe('true');

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Changes' }), { key: 'Home' });
    expect(screen.getByRole('tab', { name: 'Overview' }).getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Overview' }));
  });

  it('puts the fill under the selected tab after a click, an arrow and a count change', () => {
    const { rerender } = render(<Harness initial="overview" />);
    expect(fillOf()?.style.translate).toBe('0px 0');
    expect(fillOf()?.style.width).toBe('120px');

    fireEvent.click(screen.getByRole('tab', { name: /Comments/ }));
    expect(fillOf()?.style.translate).toBe('124px 0');

    fireEvent.keyDown(screen.getByRole('tab', { name: /Comments/ }), { key: 'ArrowRight' });
    const changes = screen.getByRole('tab', { name: 'Changes' });
    expect(fillOf()?.style.translate).toBe(`${changes.offsetLeft}px 0`);
    expect(changes.offsetLeft).toBeGreaterThan(124);
    expect(fillOf()?.style.width).toBe(`${changes.offsetWidth}px`);

    fireEvent.click(screen.getByRole('tab', { name: /Comments/ }));
    const before = fillOf()?.style.width;
    rerender(
      <Harness
        initial="comments"
        options={OPTIONS.map((option) =>
          option.value === 'comments' ? { ...option, badge: 1234 } : option,
        )}
      />,
    );
    expect(fillOf()?.style.width).not.toBe(before);
    expect(fillOf()?.style.width).toBe(
      `${screen.getByRole('tab', { name: /Comments/ }).offsetWidth}px`,
    );
  });

  it('slides the fill once the first paint is done', () => {
    render(<Harness initial="overview" />);
    expect(fillOf()?.getAttribute('data-animated')).toBe('true');
  });

  it('sets no transition under reduced motion', () => {
    stubMotion({ isReduced: true });
    render(<Harness initial="overview" />);
    fireEvent.click(screen.getByRole('tab', { name: /Comments/ }));

    expect(fillOf()?.getAttribute('data-animated')).toBe('false');
  });

  it('truncates a long label and names it in a tooltip on hover', () => {
    const long = 'A very long page name that cannot fit';
    render(<Harness initial="overview" options={[...OPTIONS, { value: 'long', label: long }]} />);

    const label = screen.getByText(long);
    expect(label.className).toContain('truncate');
    expect(label.closest('[role="tab"]')?.className).toContain('max-w-[200px]');
    act(() => {
      screen.getByRole('tab', { name: long }).focus();
    });
    expect(screen.getByRole('tooltip').textContent).toBe(long);
  });

  it('shows no tooltip on a label that fits', () => {
    render(<Harness initial="overview" />);

    act(() => {
      screen.getByRole('tab', { name: 'Overview' }).focus();
    });
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('scrolls the selected tab into view', () => {
    render(<Harness initial="overview" />);
    const viewport = document.querySelector<HTMLElement>('[role="tablist"]')?.parentElement;
    if (viewport == null) {
      throw new Error('the tablist has no scroll viewport');
    }
    Object.defineProperty(viewport, 'clientWidth', { configurable: true, value: 100 });

    fireEvent.click(screen.getByRole('tab', { name: 'Changes' }));

    const changes = screen.getByRole('tab', { name: 'Changes' });
    expect(viewport.scrollLeft).toBe(changes.offsetLeft + changes.offsetWidth - 100);
  });
});
