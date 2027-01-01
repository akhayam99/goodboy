import { describe, expect, it } from 'vitest';
import type { MountCleanupProposal } from '@goodboy/types';
import { TEST_NOW } from '@goodboy/types/testing';
import { gitlabMrFixture } from '../mount-request/testing/gitlabMrFixture';
import { isOfferOutdated } from './isOfferOutdated';

const PROPOSAL: MountCleanupProposal = {
  requestId: 'cleanup:merge_cleanup:mount-ledger:ak/ledger-core',
  sessionId: gitlabMrFixture.session.id,
  mountId: gitlabMrFixture.ledgerMount,
  projectId: gitlabMrFixture.ledger.id,
  reason: 'merge_cleanup',
  repoRoot: '/repos/ledger-core',
  worktreePath: '/worktrees/ledger-core',
  branch: 'ak/ledger-core',
  sizeBytes: null,
  request: {
    provider: 'gitlab',
    host: 'gitlab.com',
    repoSlug: 'acme/ledger-core',
    prNumber: 418,
  },
  createdAt: TEST_NOW,
};

const MERGED = { provider: 'gitlab', number: 418, state: 'merged' } as const;

describe('isOfferOutdated', () => {
  it('keeps the offer of the merged request the branch still shows', () => {
    expect(isOfferOutdated({ proposal: PROPOSAL, request: MERGED })).toBe(false);
  });

  it('keeps the offer while the request of the branch is not known', () => {
    expect(isOfferOutdated({ proposal: PROPOSAL, request: null })).toBe(false);
  });

  it.each([
    { name: 'a new open request', request: { ...MERGED, number: 419, state: 'open' } },
    { name: 'a newer merged request', request: { ...MERGED, number: 419 } },
    { name: 'the same request, not merged', request: { ...MERGED, state: 'open' } },
    { name: 'a request of another host', request: { ...MERGED, provider: 'github' } },
  ] as const)('drops the offer when the branch shows $name', ({ request }) => {
    expect(isOfferOutdated({ proposal: PROPOSAL, request })).toBe(true);
  });

  it('never judges an archive offer by the request', () => {
    const proposal = { ...PROPOSAL, reason: 'archive' as const };

    expect(isOfferOutdated({ proposal, request: { ...MERGED, state: 'open' } })).toBe(false);
  });
});
