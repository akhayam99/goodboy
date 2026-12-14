import { describe, expect, it } from 'vitest';
import { brandId, type AgentId, type SessionArtifact, type SessionId } from '@goodboy/types';
import { buildStoryReportArtifact } from '../../../../test/storyHarness/builders';
import { artifactMetaFields } from './artifactMetaFields';

type Params = {
  readonly reportType: string;
};

const reportOf = ({ reportType }: Params): SessionArtifact =>
  buildStoryReportArtifact({
    sessionId: brandId<SessionId>({ value: 'session-ledger-core' }),
    agentId: brandId<AgentId>({ value: 'agent-reviewer' }),
    title: 'Review 71c2903 (NW-1) v1',
    metadata: { reportType },
  });

describe('artifactMetaFields', () => {
  it('names a review as a review, not as a session summary', () => {
    expect(artifactMetaFields({ artifact: reportOf({ reportType: 'review' }) }).eyebrowLabel).toBe(
      'Review',
    );
  });

  it('keeps the labels of the known report types', () => {
    expect(
      artifactMetaFields({ artifact: reportOf({ reportType: 'session-summary' }) }).eyebrowLabel,
    ).toBe('Session summary');
    expect(
      artifactMetaFields({ artifact: reportOf({ reportType: 'pr-report' }) }).eyebrowLabel,
    ).toBe('Local change report');
  });

  it('turns an unknown type into plain words and an empty one into Report', () => {
    expect(
      artifactMetaFields({ artifact: reportOf({ reportType: 'incident-timeline' }) }).eyebrowLabel,
    ).toBe('Incident timeline');
    expect(artifactMetaFields({ artifact: reportOf({ reportType: '' }) }).eyebrowLabel).toBe(
      'Report',
    );
  });

  it('trims after the separators are replaced', () => {
    expect(artifactMetaFields({ artifact: reportOf({ reportType: '--' }) }).eyebrowLabel).toBe(
      'Report',
    );
    expect(
      artifactMetaFields({ artifact: reportOf({ reportType: '_incident' }) }).eyebrowLabel,
    ).toBe('Incident');
  });

  it('carries the kind and a date, with no workspace slug and no id', () => {
    const meta = artifactMetaFields({ artifact: reportOf({ reportType: 'review' }) });

    expect(`${meta.eyebrowLabel} ${meta.dateLabel}`).not.toMatch(/[0-9a-f]{8}/i);
    expect(meta.dateLabel.length).toBeGreaterThan(0);
  });
});
