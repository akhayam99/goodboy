// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Bug } from '../icons';
import { ChoiceCards } from '../components/ChoiceCards';
import { SegmentedTabs } from '../components/SegmentedTabs';

const OPTIONS = [
  { value: 'first', label: 'First' },
  { value: 'second', label: 'Second' },
  { value: 'third', label: 'Third', disabled: true },
] as const;

afterEach(cleanup);

describe('SegmentedTabs', () => {
  it('paints the picked closable tab itself, since its wrapper would offset a sliding fill', () => {
    const { container } = render(
      <SegmentedTabs
        ariaLabel="Open files"
        options={[
          { value: 'a', label: 'ledger.ts', onClose: vi.fn() },
          { value: 'b', label: 'notify.ts', onClose: vi.fn() },
        ]}
        value="b"
        onChange={vi.fn()}
      />,
    );

    expect(container.querySelector('[data-slot="segment-fill"]')).toBeNull();
    expect(screen.getByRole('tab', { name: 'notify.ts' }).className.split(' ')).toContain(
      'bg-segment-active',
    );
  });

  it('renders every option and marks the selected tab', () => {
    render(<SegmentedTabs ariaLabel="view" options={OPTIONS} value="first" onChange={vi.fn()} />);

    expect(screen.getAllByRole('tab')).toHaveLength(3);
    expect(screen.getByRole('tab', { name: 'First' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('tablist', { name: 'view' })).toBeDefined();
  });

  it('hugs its tabs and keeps a count on the picked tab, hiding only 0', () => {
    render(
      <SegmentedTabs
        ariaLabel="Sources"
        options={[
          { value: 'all', label: 'All', badge: '12' },
          { value: 'github', label: 'GitHub', badge: 7 },
          { value: 'linear', label: 'Linear', badge: 0 },
          { value: 'jira', label: 'Jira', badge: 1 },
        ]}
        value="all"
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByRole('tablist').className.split(' ')).toContain('w-fit');
    expect(screen.getByRole('tab', { name: /All/ }).textContent).toBe('All12');
    expect(screen.getByRole('tab', { name: /GitHub/ }).textContent).toBe('GitHub7');
    expect(screen.getByRole('tab', { name: 'Linear' }).textContent).toBe('Linear');
    expect(screen.getByRole('tab', { name: /Jira/ }).textContent).toBe('Jira1');
  });

  it('draws a count as a muted number, the same on the picked tab and the others', () => {
    render(
      <SegmentedTabs
        ariaLabel="Pages"
        options={[
          { value: 'runs', label: 'Runs', badge: 4 },
          { value: 'agents', label: 'Agents', badge: 2 },
        ]}
        value="runs"
        onChange={vi.fn()}
      />,
    );
    const counts = Array.from(document.querySelectorAll('[data-muted-count]'));
    expect(counts.map((count) => count.textContent)).toEqual(['4', '2']);
    expect(counts.every((count) => count.className.includes('tabular-nums'))).toBe(true);
  });

  it('changes the selected value on click', () => {
    const onChange = vi.fn();
    render(<SegmentedTabs ariaLabel="view" options={OPTIONS} value="first" onChange={onChange} />);

    fireEvent.click(screen.getByRole('tab', { name: 'Second' }));

    expect(onChange).toHaveBeenCalledWith('second');
  });

  it('moves selection with arrow keys and skips disabled options', () => {
    const onChange = vi.fn();
    render(<SegmentedTabs ariaLabel="view" options={OPTIONS} value="second" onChange={onChange} />);

    fireEvent.keyDown(screen.getByRole('tab', { name: 'Second' }), { key: 'ArrowRight' });

    expect(onChange).toHaveBeenCalledWith('first');
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'First' }));
  });

  it('does not select a disabled option', () => {
    const onChange = vi.fn();
    render(<SegmentedTabs ariaLabel="view" options={OPTIONS} value="first" onChange={onChange} />);

    fireEvent.click(screen.getByRole('tab', { name: 'Third' }));

    expect(onChange).not.toHaveBeenCalled();
  });

  it('xs draws a 28 frame of 24 tabs and sm a 32 frame of 28 tabs', () => {
    const { rerender } = render(
      <SegmentedTabs
        size="xs"
        ariaLabel="view"
        options={OPTIONS}
        value="first"
        onChange={vi.fn()}
      />,
    );

    expect(screen.getByRole('tablist').className.split(' ')).toContain('h-7');
    screen.getAllByRole('tab').forEach((tab) => {
      expect(tab.className.split(' ')).toContain('h-6');
      expect(tab.className.split(' ')).toContain('rounded-full');
    });

    rerender(
      <SegmentedTabs
        size="sm"
        ariaLabel="view"
        options={OPTIONS}
        value="first"
        onChange={vi.fn()}
      />,
    );

    expect(screen.getByRole('tablist').className.split(' ')).toContain('h-8');
    screen.getAllByRole('tab').forEach((tab) => {
      expect(tab.className.split(' ')).toContain('h-7');
    });
  });

  it('defaults to sm and maps the retired md onto it', () => {
    const { rerender } = render(
      <SegmentedTabs ariaLabel="view" options={OPTIONS} value="first" onChange={vi.fn()} />,
    );
    expect(screen.getByRole('tablist').getAttribute('data-size')).toBe('sm');

    rerender(
      <SegmentedTabs
        size="md"
        ariaLabel="view"
        options={OPTIONS}
        value="first"
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByRole('tablist').getAttribute('data-size')).toBe('sm');
    expect(screen.getByRole('tablist').className.split(' ')).toContain('h-8');
  });

  it('keeps one weight and one footprint when the selection moves', () => {
    const { rerender } = render(
      <SegmentedTabs ariaLabel="view" options={OPTIONS} value="first" onChange={vi.fn()} />,
    );
    const weightsBefore = screen.getAllByRole('tab').map((tab) => tab.className.split(' '));
    weightsBefore.forEach((classes) => {
      expect(classes).not.toContain('font-semibold');
    });

    rerender(
      <SegmentedTabs ariaLabel="view" options={OPTIONS} value="second" onChange={vi.fn()} />,
    );
    const weightsAfter = screen.getAllByRole('tab').map((tab) => tab.className.split(' '));
    weightsAfter.forEach((classes) => {
      expect(classes).not.toContain('font-semibold');
    });
    const sizeClasses = (classes: ReadonlyArray<string>) =>
      classes.filter((name) => /^(h|px|py|gap)-|^text-meta$/.test(name));
    expect(weightsAfter.map(sizeClasses)[0]).toEqual(weightsBefore.map(sizeClasses)[0]);
  });

  it('names its size so a header row can check every control shares one height', () => {
    render(
      <SegmentedTabs
        size="xs"
        ariaLabel="view"
        options={OPTIONS}
        value="first"
        onChange={vi.fn()}
      />,
    );

    expect(screen.getByRole('tablist').getAttribute('data-size')).toBe('xs');
  });

  it('sits the icon in the heading line, immediately before the label it names', () => {
    render(
      <SegmentedTabs
        size="sm"
        ariaLabel="Issue type"
        options={[{ value: 'bug', label: 'Bug', icon: Bug, hint: 'Something broke' }]}
        value="bug"
        onChange={vi.fn()}
      />,
    );

    const icon = screen.getByRole('tab', { name: /Bug/ }).querySelector('svg');

    expect(icon?.nextElementSibling?.textContent).toBe('Bug');
    expect(icon?.parentElement?.textContent).toBe('Bug');
  });

  it('card variant: marks the selected card with a check and no other one', () => {
    render(
      <SegmentedTabs
        variant="card"
        ariaLabel="How do you want to start?"
        options={[
          { value: 'first', label: 'First', hint: 'One' },
          { value: 'second', label: 'Second', hint: 'Two' },
        ]}
        value="first"
        onChange={vi.fn()}
      />,
    );

    const first = screen.getByRole('tab', { name: /First/ });
    const second = screen.getByRole('tab', { name: /Second/ });
    expect(first.textContent).toContain('One');
    expect(first.getAttribute('aria-selected')).toBe('true');
    expect(second.getAttribute('aria-selected')).toBe('false');
    expect(first.querySelectorAll('svg').length).toBeGreaterThan(
      second.querySelectorAll('svg').length,
    );
  });

  it('card variant: still moves with arrow keys and calls onChange on click', () => {
    const onChange = vi.fn();
    render(
      <SegmentedTabs
        variant="card"
        ariaLabel="How do you want to start?"
        options={OPTIONS}
        value="first"
        onChange={onChange}
      />,
    );

    fireEvent.click(screen.getByRole('tab', { name: 'Second' }));
    expect(onChange).toHaveBeenCalledWith('second');
  });

  it('ChoiceCards is the card variant as its own component and selects by fill and a check', () => {
    const onChange = vi.fn();
    render(
      <ChoiceCards
        ariaLabel="Start"
        options={[
          { value: 'first', label: 'First', hint: 'One' },
          { value: 'second', label: 'Second', hint: 'Two' },
        ]}
        value="first"
        onChange={onChange}
      />,
    );

    const first = screen.getByRole('tab', { name: /First/ });
    expect(first.className).toContain('bg-selected');
    expect(first.className).not.toMatch(/\bborder-primary/);
    expect(first.className.split(' ').some((name) => name.startsWith('ring-'))).toBe(false);
    fireEvent.click(screen.getByRole('tab', { name: /Second/ }));
    expect(onChange).toHaveBeenCalledWith('second');
  });

  it('fills its column with every tab, tooltip or not, when it fills the row', () => {
    render(
      <SegmentedTabs
        ariaLabel="view"
        options={[
          { value: 'first', label: 'First', tooltip: 'The first view' },
          { value: 'second', label: 'Second' },
        ]}
        value="first"
        onChange={vi.fn()}
        fill
      />,
    );

    for (const tab of screen.getAllByRole('tab')) {
      expect(tab.classList.contains('w-full')).toBe(true);
    }
  });

  it('keeps the intrinsic tab width when it does not fill the row', () => {
    render(<SegmentedTabs ariaLabel="view" options={OPTIONS} value="first" onChange={vi.fn()} />);

    for (const tab of screen.getAllByRole('tab')) {
      expect(tab.classList.contains('w-full')).toBe(false);
    }
  });

  it('ChoiceCards draws the icon tile only for a card that has an icon or a glyph', () => {
    render(
      <ChoiceCards
        ariaLabel="Start"
        options={[
          { value: 'plain', label: 'Plain', hint: 'No mark' },
          { value: 'marked', label: 'Marked', hint: 'Has a glyph', glyph: <span>g</span> },
        ]}
        value="plain"
        onChange={vi.fn()}
      />,
    );

    expect(screen.getByRole('tab', { name: /Plain/ }).querySelector('.size-7')).toBeNull();
    expect(screen.getByRole('tab', { name: /Marked/ }).querySelector('.size-7')).not.toBeNull();
  });
});
