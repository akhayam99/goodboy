// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { FindBar, type FindBarProps } from '../components/FindBar';

afterEach(cleanup);

const baseProps = (): FindBarProps => ({
  label: 'Find in page',
  placeholder: 'Find in this page',
  value: 'credit',
  summary: '2 of 6',
  canStep: true,
  placement: 'window',
  focusStep: null,
  onChange: vi.fn(),
  onStep: vi.fn(),
  onClose: vi.fn(),
});

const field = (): HTMLInputElement =>
  screen.getByRole<HTMLInputElement>('textbox', { name: 'Find in page' });

describe('FindBar', () => {
  it('shows the text, the count and the three buttons', () => {
    render(<FindBar {...baseProps()} />);

    expect(field().value).toBe('credit');
    expect(field().placeholder).toBe('Find in this page');
    expect(screen.getByRole('status').textContent).toBe('2 of 6');
    screen.getByRole('button', { name: 'Previous match' });
    screen.getByRole('button', { name: 'Next match' });
    screen.getByRole('button', { name: 'Close find' });
  });

  it('enters with popover-in without the caller adding a class', () => {
    render(<FindBar {...baseProps()} />);

    expect(screen.getByRole('search').className).toContain('motion-safe:animate-popover-in');
  });

  it('keeps one look and moves only by placement', () => {
    const placements = ['window', 'pane', 'inline'] as const;
    const classes = placements.map((placement) => {
      const view = render(<FindBar {...baseProps()} placement={placement} />);
      const bar = screen.getByRole('search');
      const attribute = bar.getAttribute('data-placement');
      const className = bar.className;
      view.unmount();
      return { attribute, className };
    });

    expect(classes.map((entry) => entry.attribute)).toEqual([...placements]);
    expect(classes[0]?.className).toContain('fixed');
    expect(classes[1]?.className).toContain('absolute');
    expect(classes[2]?.className).toContain('relative');
    for (const entry of classes) {
      expect(entry.className).toContain('w-90');
      expect(entry.className).toContain('h-10');
    }
  });

  it('reports each typed value', () => {
    const props = baseProps();
    render(<FindBar {...props} />);

    fireEvent.change(field(), { target: { value: 'credits' } });

    expect(props.onChange).toHaveBeenCalledWith({ value: 'credits' });
  });

  it('steps forward on Enter and backward on Shift Enter', () => {
    const props = baseProps();
    render(<FindBar {...props} />);

    fireEvent.keyDown(field(), { key: 'Enter' });
    fireEvent.keyDown(field(), { key: 'Enter', shiftKey: true });

    expect(props.onStep).toHaveBeenNthCalledWith(1, { isBackwards: false });
    expect(props.onStep).toHaveBeenNthCalledWith(2, { isBackwards: true });
  });

  it('steps with the buttons and closes with the close button and Escape', () => {
    const props = baseProps();
    render(<FindBar {...props} />);

    fireEvent.click(screen.getByRole('button', { name: 'Previous match' }));
    fireEvent.click(screen.getByRole('button', { name: 'Next match' }));
    fireEvent.click(screen.getByRole('button', { name: 'Close find' }));
    fireEvent.keyDown(field(), { key: 'Escape' });

    expect(props.onStep).toHaveBeenNthCalledWith(1, { isBackwards: true });
    expect(props.onStep).toHaveBeenNthCalledWith(2, { isBackwards: false });
    expect(props.onClose).toHaveBeenCalledTimes(2);
  });

  it('disables the step buttons when there is nothing to step through', () => {
    render(<FindBar {...baseProps()} canStep={false} summary="No match" />);

    expect(screen.getByRole('button', { name: 'Previous match' })).toHaveProperty('disabled', true);
    expect(screen.getByRole('button', { name: 'Next match' })).toHaveProperty('disabled', true);
  });

  it('lets the caller handle a key first and skips its own handling then', () => {
    const props = baseProps();
    const onKeyDown = vi.fn(({ event }: { event: { preventDefault: () => void } }) =>
      event.preventDefault(),
    );
    render(<FindBar {...props} onKeyDown={onKeyDown} />);

    fireEvent.keyDown(field(), { key: 'Enter' });

    expect(onKeyDown).toHaveBeenCalledTimes(1);
    expect(props.onStep).not.toHaveBeenCalled();
  });

  it('puts the cursor in the field and selects it when the focus step is set or moves', () => {
    const props = baseProps();
    const view = render(<FindBar {...props} focusStep={1} />);

    expect(document.activeElement).toBe(field());
    expect(field().selectionStart).toBe(0);
    expect(field().selectionEnd).toBe(6);

    field().blur();
    view.rerender(<FindBar {...props} focusStep={2} />);

    expect(document.activeElement).toBe(field());
  });

  it('leaves the focus alone with no focus step', () => {
    render(<FindBar {...baseProps()} focusStep={null} />);

    expect(document.activeElement).not.toBe(field());
  });

  it('mutes and warns the count by tone', () => {
    const view = render(<FindBar {...baseProps()} isSummaryMuted />);
    expect(screen.getByRole('status').className).toContain('text-faint-foreground');

    view.rerender(<FindBar {...baseProps()} isSummaryDanger />);
    expect(screen.getByRole('status').className).toContain('text-danger');
  });
});
