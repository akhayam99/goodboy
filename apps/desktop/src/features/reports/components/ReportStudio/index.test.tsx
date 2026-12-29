// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { SessionId } from '@goodboy/types';
import { ReportStudio } from './index';

const SESSION_ID = 'session-1' as SessionId;

const report = {
  id: 'report-1',
  sessionId: 'session-1',
  agentId: 'agent-report',
  workflowRunId: null,
  kind: 'report',
  schemaVersion: 1,
  title: 'Session report',
  sourceFormat: 'markdown',
  sourceText: '# Outcome\n\nagent-1 shipped it.\n\n## Risks\n\nnone.',
  metadata: { reportType: 'session-summary' },
  status: 'active',
  revision: 1,
  sourceTurnId: 'run-1',
  createdAt: '2026-09-15T10:00:00.000Z',
  updatedAt: '2026-09-15T10:00:00.000Z',
};

const LONG_TEXT = 'one rounding per batch keeps the ledger straight. '.repeat(40);

const LONG_SOURCE = [
  '# Outcome',
  LONG_TEXT,
  '## Risks',
  'first.',
  '## Risks',
  'second.',
  '## Next',
  'none.',
].join('\n\n');

const renderStudio = (overrides: Record<string, unknown> = {}) =>
  render(
    <ReportStudio
      sessionId={SESSION_ID}
      headSlot={null}
      artifact={JSON.parse(JSON.stringify({ ...report, ...overrides }))}
    />,
  );

afterEach(cleanup);

describe('ReportStudio', () => {
  it('leaves a short report without an outline', () => {
    renderStudio();
    expect(screen.queryByRole('navigation', { name: 'Report outline' })).toBeNull();
    expect(screen.queryByTestId('report-outline-toggle')).toBeNull();
  });

  it('renders the heading outline beside the readable body of a long report', () => {
    renderStudio({ sourceText: LONG_SOURCE });
    const outline = screen.getByRole('navigation', { name: 'Report outline' });
    expect([...outline.querySelectorAll('button')].map((node) => node.textContent)).toEqual([
      'Outcome',
      'Risks',
      'Risks',
      'Next',
    ]);
    expect(screen.getByRole('heading', { level: 1, name: 'Outcome' })).toBeDefined();
  });

  it('pins the outline rail below the pinned zone so it survives the body scroll', () => {
    renderStudio({ sourceText: LONG_SOURCE });
    const rail = screen.getByTestId('report-outline-rail');
    expect(rail.className).toMatch(/(^| )sticky top-0( |$)/);
    expect(rail.className).not.toContain('--reveal-inset');
    expect(rail.className).toContain('self-start');
    expect(rail.querySelector('.overflow-y-auto')).not.toBeNull();
  });

  it('renders the report through the document template, not the chat markdown scale', () => {
    renderStudio();
    const document = screen.getByTestId('artifact-document');
    expect(document.getAttribute('data-medium')).toBe('screen');
    expect(document.innerHTML).not.toContain('text-xs');
  });

  it('draws no title of its own, the pane head owns it, and the body heading is dropped', () => {
    renderStudio({
      title: 'Rounding drift in ledger-core postings',
      sourceText: `# Rounding drift in ledger-core postings\n\n${LONG_SOURCE.replace('# Outcome', '## What was wrong')}`,
    });
    expect(
      screen.queryAllByRole('heading', { name: 'Rounding drift in ledger-core postings' }),
    ).toHaveLength(0);
    expect(screen.queryByText(/ledger-core postings$/)).toBeNull();
    const outline = screen.getByRole('navigation', { name: 'Report outline' });
    expect([...outline.querySelectorAll('button')].map((node) => node.textContent)).toEqual([
      'What was wrong',
      'Risks',
      'Risks',
      'Next',
    ]);
  });

  it('carries no edit field and no Regenerate button, the shell header owns both', () => {
    renderStudio();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Regenerate' })).toBeNull();
  });

  it('scrolls to the repeated heading the reader picked, not to the first of its name', () => {
    const scrolled: Array<Element> = [];
    Element.prototype.scrollIntoView = function scrollIntoView(this: Element) {
      scrolled.push(this);
    };
    renderStudio({ sourceText: LONG_SOURCE });
    const outline = screen.getByRole('navigation', { name: 'Report outline' });
    const entries = [...outline.querySelectorAll('button')];
    fireEvent.click(entries[2]!);
    expect(scrolled).toHaveLength(1);
    expect(scrolled[0]).toBe(screen.getAllByRole('heading', { name: 'Risks' })[1]);
  });
});
