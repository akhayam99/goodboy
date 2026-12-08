// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { SectionHeader } from '../components/SectionHeader';

afterEach(cleanup);

const glyph = <svg data-testid="glyph" />;

describe('SectionHeader, page size', () => {
  it('anchors the glyph on the heading line box instead of the top of the column', () => {
    render(<SectionHeader size="page" label="Decisions" icon={glyph} />);

    const heading = screen.getByRole('heading', { level: 2, name: 'Decisions' });
    const cluster = screen.getByTestId('glyph').parentElement?.parentElement;

    expect(cluster).toBe(heading.parentElement);
    expect(cluster?.className).toContain('items-center');
  });

  it('takes the heading line height from the title role, so the pair lands on whole pixels', () => {
    render(<SectionHeader size="page" label="Session summary" icon={glyph} />);

    expect(screen.getByRole('heading', { level: 2 }).className).toContain('text-title');
  });

  it('keeps a taller action out of the pair, so it cannot lift the glyph off the text', () => {
    render(
      <SectionHeader
        size="page"
        label="Decisions"
        icon={glyph}
        action={<button type="button" className="h-7" />}
      />,
    );

    const cluster = screen.getByTestId('glyph').parentElement?.parentElement;

    expect(cluster?.contains(screen.getByRole('button'))).toBe(false);
  });

  it('shows the description as a tooltip on the title, not as a line', () => {
    render(
      <SectionHeader
        size="page"
        label="Decisions"
        icon={glyph}
        hint="One row per choice already settled."
      />,
    );

    expect(screen.queryByText('One row per choice already settled.')).toBeNull();
  });
});

describe('SectionHeader, eyebrow size', () => {
  it('labels the section without adding a heading to the outline', () => {
    render(<SectionHeader label="Versions" icon={glyph} hint="restore any of them" />);

    expect(screen.queryByRole('heading')).toBeNull();
    expect(screen.getByText('Versions')).toBeDefined();
    expect(screen.queryByText('restore any of them')).toBeNull();
  });

  it('sets the title at the heading role in foreground, with no visible description', () => {
    render(<SectionHeader label="Decisions" hint="One row per choice already settled." />);

    const title = screen.getByText('Decisions');
    expect(title.className).toContain('text-heading');
    expect(title.className).toContain('text-foreground');
    expect(screen.queryByText('One row per choice already settled.')).toBeNull();
  });

  it('keeps the heading in the outline when a reading surface asks for one', () => {
    render(<SectionHeader label="Session summary" headingLevel={2} />);

    const heading = screen.getByRole('heading', { level: 2, name: 'Session summary' });

    expect(heading.textContent).toBe('Session summary');
  });

  it('leaves a promoted heading on the group grade rather than the page grade', () => {
    render(<SectionHeader label="Session summary" headingLevel={2} />);

    const heading = screen.getByRole('heading', { level: 2 });

    expect(heading.className).toContain('text-heading');
    expect(heading.className).not.toContain('text-title');
  });

  it('takes a third-level heading for a block nested inside a section', () => {
    render(<SectionHeader label="Decisions" headingLevel={3} />);

    expect(screen.getByRole('heading', { level: 3, name: 'Decisions' })).toBeDefined();
  });

  it('sits the meta slot beside the label rather than out with the action', () => {
    render(
      <SectionHeader
        label="Your scripts"
        headingLevel={3}
        meta={<span data-testid="meta">3</span>}
        action={<button type="button">refresh</button>}
      />,
    );

    const heading = screen.getByRole('heading', { level: 3 });
    const meta = screen.getByTestId('meta');
    const pair = meta.parentElement;

    expect(pair?.contains(heading)).toBe(true);
    expect(pair?.contains(screen.getByRole('button'))).toBe(false);
  });

  it('renders nothing extra when the meta slot is absent', () => {
    render(<SectionHeader label="Manifest scripts" headingLevel={3} />);

    const heading = screen.getByRole('heading', { level: 3 });

    expect(heading.parentElement?.children.length).toBe(1);
  });
});

describe('SectionHeader, meta slot on page size', () => {
  it('sits the meta slot beside the heading rather than out with the action', () => {
    render(
      <SectionHeader
        size="page"
        label="Decisions"
        meta={<span data-testid="meta">3</span>}
        action={<button type="button">refresh</button>}
      />,
    );

    const heading = screen.getByRole('heading', { level: 2 });
    const meta = screen.getByTestId('meta');

    expect(heading.parentElement).toBe(meta.parentElement);
    expect(heading.parentElement?.contains(screen.getByRole('button'))).toBe(false);
  });

  it('renders nothing extra when the meta slot is absent', () => {
    render(<SectionHeader size="page" label="Decisions" />);

    const heading = screen.getByRole('heading', { level: 2 });

    expect(heading.parentElement?.children.length).toBe(1);
  });
});
