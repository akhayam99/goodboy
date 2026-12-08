// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { Band } from '../components/Band';
import { FieldRow } from '../components/FieldRow';

afterEach(cleanup);

describe('FieldRow', () => {
  it('floors the label column width and keeps the control column from shrinking', () => {
    render(
      <FieldRow label="Default provider" help="New sessions start on it.">
        <div className="flex max-w-64 flex-wrap justify-end gap-1">
          <button type="button">anthropic</button>
        </div>
      </FieldRow>,
    );
    const label = screen.getByText('Default provider');
    const labelBlock = label.parentElement;
    const controlBlock = labelBlock?.nextElementSibling;

    expect(labelBlock?.className).toContain('min-w-40');
    expect(controlBlock?.className).toContain('shrink-0');
    expect(controlBlock?.className).not.toContain('min-w-0');
  });

  it('sets the label at the interface role and the help one role under, in muted text', () => {
    render(
      <FieldRow label="Default provider" help="New sessions start on it.">
        <button type="button">anthropic</button>
      </FieldRow>,
    );

    expect(screen.getByText('Default provider').className).toContain('text-ui');
    expect(screen.getByText('Default provider').className).toContain('text-foreground');
    const help = screen.getByText('New sessions start on it.');
    expect(help.className).toContain('text-meta');
    expect(help.className).toContain('text-muted-foreground');
    expect(help.className).not.toContain('leading-relaxed');
  });

  it('ends a plain control on the row edge and gives a menu its own cell', () => {
    const { container } = render(
      <>
        <FieldRow label="Theme">
          <button type="button">Dark</button>
        </FieldRow>
        <FieldRow label="Density" menu={<button type="button">reset</button>}>
          <button type="button">Compact</button>
        </FieldRow>
      </>,
    );

    const controls = Array.from(container.querySelectorAll('button')).filter(
      (button) => button.textContent !== 'reset',
    );
    const [first, second] = controls.map((control) => control.nextElementSibling);
    expect(first?.className).toContain('hidden');
    expect(second?.className).toContain('w-8');
    expect(second?.querySelector('button')?.textContent).toBe('reset');
  });

  it('spaces fields 16 apart outside a band and 8 apart inside one', () => {
    const { container, rerender } = render(
      <FieldRow label="Theme">
        <button type="button">Dark</button>
      </FieldRow>,
    );
    expect(container.firstElementChild?.className).toContain('py-2');

    rerender(
      <Band>
        <FieldRow label="Theme">
          <button type="button">Dark</button>
        </FieldRow>
      </Band>,
    );
    const row = container.querySelector('[data-band]')?.firstElementChild;
    expect(row?.className).toContain('py-1');
  });
});
