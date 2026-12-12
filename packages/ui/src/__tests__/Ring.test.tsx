// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { Ring } from '../components/Ring';

const CIRCUMFERENCE = 2 * Math.PI * 11;

const reduceMotion = ({ isReduced }: { readonly isReduced: boolean }) => {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: isReduced && query === '(prefers-reduced-motion: reduce)',
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
};

describe('Ring', () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('draws a determinate arc for the fraction it receives', () => {
    const { container } = render(<Ring fraction={0.4} tone="neutral" />);

    expect(container.querySelector('[data-ring]')?.getAttribute('data-ring')).toBe('determinate');
    expect(container.querySelector('[data-ring-arc]')?.getAttribute('stroke-dasharray')).toBe(
      `${0.4 * CIRCUMFERENCE} ${CIRCUMFERENCE}`,
    );
  });

  it('clamps a fraction past the ends to the full ring or an empty arc', () => {
    const { container, rerender } = render(<Ring fraction={1.6} tone="danger" />);

    expect(container.querySelector('[data-ring-arc]')?.getAttribute('stroke-dasharray')).toBe(
      `${CIRCUMFERENCE} ${CIRCUMFERENCE}`,
    );

    rerender(<Ring fraction={-1} tone="danger" />);

    expect(container.querySelector('[data-ring-arc]')?.getAttribute('stroke-dasharray')).toBe(
      `0 ${CIRCUMFERENCE}`,
    );
  });

  it('draws only the track when it has no fraction and is not indeterminate', () => {
    const { container } = render(<Ring fraction={null} tone="neutral" />);

    expect(container.querySelector('[data-ring]')?.getAttribute('data-ring')).toBe('empty');
    expect(container.querySelector('[data-ring-arc]')).toBeNull();
  });

  it('draws a short arc that turns when it is indeterminate', () => {
    reduceMotion({ isReduced: false });
    const { container } = render(<Ring fraction={null} isIndeterminate tone="neutral" />);

    expect(container.querySelector('[data-ring]')?.getAttribute('data-ring')).toBe('indeterminate');
    expect(container.querySelector('[data-ring-arc]')?.getAttribute('stroke-dasharray')).toBe(
      `${0.25 * CIRCUMFERENCE} ${CIRCUMFERENCE}`,
    );
    expect(container.querySelector('animateTransform')).not.toBeNull();
  });

  it('keeps the indeterminate arc still under reduced motion', () => {
    reduceMotion({ isReduced: true });
    const { container } = render(<Ring fraction={null} isIndeterminate tone="neutral" />);

    expect(container.querySelector('[data-ring-arc]')).not.toBeNull();
    expect(container.querySelector('animateTransform')).toBeNull();
  });

  it('carries the tone for the colour roles to read', () => {
    const { container } = render(<Ring fraction={1} tone="warning" />);

    expect(container.querySelector('[data-ring]')?.getAttribute('data-tone')).toBe('warning');
  });

  it('centres its children inside the ring, hidden from assistive tech', () => {
    const { getByText } = render(
      <Ring fraction={0.5} tone="neutral">
        <span>C</span>
      </Ring>,
    );

    const child = getByText('C');
    expect(child.closest('[aria-hidden="true"]')).not.toBeNull();
  });
});
