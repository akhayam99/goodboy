// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { DemoCoachMark, type CoachMark } from './DemoCoachMark';

const coach: CoachMark = {
  hintId: 'open',
  copy: 'Open the plan',
  rect: { x: 100, y: 50, width: 40, height: 24 },
  pulse: 0,
  isWarning: false,
};

afterEach(() => {
  cleanup();
});

describe('the demo coach mark', () => {
  it('draws one outline around the target and nothing else', () => {
    render(<DemoCoachMark coach={coach} scale={2} />);
    const layer = screen.getByTestId('demo-coach-mark');
    expect(layer.children).toHaveLength(1);
    const ring = layer.firstElementChild;
    expect(ring?.getAttribute('aria-hidden')).toBe('true');
    expect(ring?.getAttribute('style')).toContain('left: 196px');
    expect(ring?.getAttribute('style')).toContain('width: 88px');
  });

  it('carries no sentence, no button and no note', () => {
    render(<DemoCoachMark coach={coach} scale={1} />);
    expect(screen.queryByText('Open the plan')).toBeNull();
    expect(screen.queryByRole('note')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByTestId('demo-spotlight')).toBeNull();
  });
});
