// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { IntegrationGlyph, type IntegrationGlyphProvider } from './index';

afterEach(cleanup);

const CASES: ReadonlyArray<{ provider: IntegrationGlyphProvider; label: string }> = [
  { provider: 'github', label: 'GitHub' },
  { provider: 'gitlab', label: 'GitLab' },
  { provider: 'linear', label: 'Linear' },
  { provider: 'sentry', label: 'Sentry' },
];

describe('IntegrationGlyph, brand marks', () => {
  it('maps every provider to a different mark', () => {
    const outlines = CASES.map(({ provider, label }) => {
      cleanup();
      render(<IntegrationGlyph provider={provider} />);
      return screen.getByRole('img', { name: label }).querySelector('path')?.getAttribute('d');
    });
    expect(new Set(outlines).size).toBe(CASES.length);
  });
});

describe('IntegrationGlyph, numeric size', () => {
  it('renders the named mark bare at the requested size', () => {
    render(<IntegrationGlyph provider="sentry" size={20} />);
    const mark = screen.getByRole('img', { name: 'Sentry' });
    expect(mark.getAttribute('width')).toBe('20');
    expect(mark.parentElement?.tagName).toBe('DIV');
    expect(mark.parentElement?.className).not.toContain('rounded');
  });
});
