// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { SectionBlock } from '../components/SectionBlock';

afterEach(cleanup);

describe('SectionBlock', () => {
  it('puts the title 8 above its content and draws no box', () => {
    render(
      <SectionBlock label="Checks" ariaLabel="Checks">
        <p>3 passed</p>
      </SectionBlock>,
    );

    const section = screen.getByRole('region', { name: 'Checks' });
    expect(section.className).toContain('gap-tight');
    expect(section.className).not.toContain('bg-');
    expect(section.className).not.toContain('border');
    expect(section.firstElementChild?.textContent).toBe('Checks');
    expect(section.lastElementChild?.textContent).toBe('3 passed');
  });

  it('shows the hint on the title only as a tooltip', () => {
    render(
      <SectionBlock label="Checks" hint="Run on every push">
        <p>3 passed</p>
      </SectionBlock>,
    );

    expect(screen.queryByText('Run on every push')).toBeNull();
  });
});
