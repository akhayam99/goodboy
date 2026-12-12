// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { DemoDock } from './DemoDock';
import type { CoachMark } from './DemoCoachMark';

const WARNING = 'Follow the outlined control first.';

const coach: CoachMark = {
  hintId: 'open',
  copy: 'Open the plan',
  rect: { x: 100, y: 100, width: 40, height: 24 },
  pulse: 0,
  isWarning: false,
};

type ViewParams = {
  readonly coach?: CoachMark;
  readonly working?: string;
  readonly instruction?: string;
};

const view = ({ coach: mark, working, instruction }: ViewParams) => (
  <DemoDock
    coach={mark}
    offscreen={undefined}
    working={working}
    instruction={instruction}
    onHide={() => {}}
    onReveal={() => {}}
  />
);

afterEach(() => {
  cleanup();
});

describe('the demo dock', () => {
  it('says why a click was blocked while the hint carries the warning, then the hint alone', () => {
    const { rerender } = render(view({ coach }));
    expect(screen.queryByText(WARNING)).toBeNull();
    rerender(view({ coach: { ...coach, pulse: 1, isWarning: true } }));
    expect(screen.getByText(WARNING).textContent).toBe(WARNING);
    rerender(view({ coach: { ...coach, pulse: 1 } }));
    expect(screen.queryByText(WARNING)).toBeNull();
  });

  it('shows the working sentence as a status when no hint is open', () => {
    render(view({ working: 'Claude is writing the plan' }));
    expect(screen.getByRole('status').textContent).toBe('Claude is writing the plan');
    expect(screen.queryByRole('note')).toBeNull();
  });

  it('shows the instruction as the one sentence when no hint is open', () => {
    render(view({ instruction: 'Press **Start session**.' }));
    expect(screen.getByTestId('demo-instruction').textContent).toBe('Press Start session.');
  });

  it('holds nothing when no hint is open and nothing is running', () => {
    render(view({}));
    expect(screen.queryByRole('note')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
