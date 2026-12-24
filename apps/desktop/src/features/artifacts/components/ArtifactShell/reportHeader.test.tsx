// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { brandId, type AgentId, type SessionId } from '@goodboy/types';
import { buildStoryReportArtifact } from '../../../../test/storyHarness/builders';
import { ReportStudio } from '../../../reports/components/ReportStudio';
import { ArtifactShellHeader } from './ArtifactShellHeader';

afterEach(cleanup);

const TITLE = 'Retried webhooks no longer double credit';

const renderHeader = () =>
  render(
    <ArtifactShellHeader
      title={TITLE}
      actions={<button type="button">Regenerate</button>}
      meta={<span>Scout</span>}
    />,
  );

describe('ArtifactShellHeader', () => {
  it('draws the one title it shows with nothing left of it', () => {
    renderHeader();

    const header = screen.getByTestId('artifact-shell-header');
    expect(header.querySelector('h1')?.textContent).toBe(TITLE);
    expect(header.querySelector('svg')).toBeNull();
    expect(screen.getAllByText(TITLE)).toHaveLength(1);
  });

  it('keeps the meta line and the actions in the head', () => {
    renderHeader();

    const header = screen.getByTestId('artifact-shell-header');
    expect(header.textContent).toContain('Scout');
    expect(header.querySelector('button')?.textContent).toBe('Regenerate');
  });

  it('puts the title in the DOM once when the head and the report body sit together', () => {
    const sessionId = brandId<SessionId>({ value: 'session-ledger-core' });
    const artifact = buildStoryReportArtifact({
      sessionId,
      agentId: brandId<AgentId>({ value: 'agent-reviewer' }),
      title: TITLE,
      sourceText: `# ${TITLE}\n\nlead.\n\n## What changed\n\nNW-1618 is non-monotonic.`,
      metadata: { reportType: 'review' },
    });
    const { container } = render(
      <>
        <ArtifactShellHeader title={TITLE} actions={null} meta={null} />
        <ReportStudio sessionId={sessionId} artifact={artifact} headSlot={null} />
      </>,
    );

    expect(container.textContent?.split(TITLE)).toHaveLength(2);
    expect(container.querySelector('.print-eyebrow')?.textContent).toContain('Review');
    expect(container.querySelector('.print-eyebrow')?.textContent).not.toMatch(/[0-9A-F]{8}/);
  });
});
