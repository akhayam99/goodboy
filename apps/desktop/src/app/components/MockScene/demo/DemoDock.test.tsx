// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { DemoDock } from './DemoDock';
import type { StepLine } from './hints/stepLineOf';

type ViewParams = {
  readonly line: StepLine | null;
  readonly isOutlined?: boolean;
  readonly isOffscreen?: boolean;
  readonly onHide?: () => void;
  readonly onReveal?: () => void;
};

const view = ({
  line,
  isOutlined = false,
  isOffscreen = false,
  onHide = () => undefined,
  onReveal = () => undefined,
}: ViewParams) => (
  <DemoDock
    line={line}
    step={{ number: 6, total: 10 }}
    isOutlined={isOutlined}
    isOffscreen={isOffscreen}
    onHide={onHide}
    onReveal={onReveal}
  />
);

const PRESS: StepLine = { kind: 'press', hintId: 'change', text: 'Press **Send** to ask for it.' };
const WORKING: StepLine = { kind: 'working', text: 'The Planner changes the plan' };

afterEach(cleanup);

describe('the demo dock', () => {
  it('says the number and what to press, in one live region', () => {
    render(view({ line: PRESS }));

    expect(screen.getByRole('status').textContent).toBe('6 of 10Press Send to ask for it.');
  });

  it('says what the work does after the press, without a number', () => {
    render(view({ line: WORKING }));

    expect(screen.getByRole('status').textContent).toBe('The Planner changes the plan');
  });

  it('keeps the line when the outline is put away, and drops only the X', () => {
    const onHide = vi.fn();
    const { rerender } = render(view({ line: PRESS, isOutlined: true, onHide }));
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss hint' }));
    expect(onHide).toHaveBeenCalledOnce();

    rerender(view({ line: PRESS }));
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByTestId('demo-instruction').textContent).toBe('Press Send to ask for it.');
  });

  it('offers Show control beside the line while the control is off the screen', () => {
    const onReveal = vi.fn();
    render(view({ line: PRESS, isOffscreen: true, onReveal }));

    fireEvent.click(screen.getByRole('button', { name: 'Show control' }));

    expect(onReveal).toHaveBeenCalledOnce();
    expect(screen.getByTestId('demo-instruction').textContent).toBe('Press Send to ask for it.');
  });

  it('holds nothing while there is nothing to say', () => {
    render(view({ line: null }));

    expect(screen.getByRole('status').textContent).toBe('');
    expect(screen.queryByRole('button')).toBeNull();
  });
});
