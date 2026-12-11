// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { UsageGauge } from '../components/UsageGauge';

const CIRCUMFERENCE = 2 * Math.PI * 11;

describe('UsageGauge', () => {
  afterEach(cleanup);

  it('names the reading through the image role', () => {
    render(
      <UsageGauge label="Claude 42% used" fraction={0.42} tone="neutral">
        <span>C</span>
      </UsageGauge>,
    );

    expect(screen.getByRole('img', { name: 'Claude 42% used' })).toBeTruthy();
  });

  it('draws the used share as the arc', () => {
    const { container } = render(
      <UsageGauge label="Codex 50% used" fraction={0.5} tone="neutral">
        <span>C</span>
      </UsageGauge>,
    );

    const arc = container.querySelector('[data-usage-arc]');
    expect(arc?.getAttribute('stroke-dasharray')).toBe(`${0.5 * CIRCUMFERENCE} ${CIRCUMFERENCE}`);
  });

  it('draws no arc without a reading', () => {
    const { container } = render(
      <UsageGauge label="Codex no usage yet" fraction={null} tone="neutral">
        <span>C</span>
      </UsageGauge>,
    );

    expect(container.querySelector('[data-usage-arc]')).toBeNull();
    expect(screen.getByRole('img').getAttribute('data-usage-ring')).toBe('empty');
  });

  it('clamps a reading past the limit to a full ring', () => {
    const { container } = render(
      <UsageGauge label="Claude out" fraction={1.4} tone="danger">
        <span>C</span>
      </UsageGauge>,
    );

    expect(container.querySelector('[data-usage-arc]')?.getAttribute('stroke-dasharray')).toBe(
      `${CIRCUMFERENCE} ${CIRCUMFERENCE}`,
    );
  });

  it('carries the tone for the colour roles to read', () => {
    render(
      <UsageGauge label="Claude 91% used" fraction={0.91} tone="warning">
        <span>C</span>
      </UsageGauge>,
    );

    expect(screen.getByRole('img').getAttribute('data-tone')).toBe('warning');
  });
});
