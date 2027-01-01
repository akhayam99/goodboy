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

const MERGED = {
  provider: 'gitlab',
  identity: {
    provider: 'gitlab',
    host: 'https://gitlab.com',
    repoSlug: 'acme/ledger-core',
    prNumber: 418,
  },
  number: 418,
  state: 'merged',
  url: 'https://gitlab.com/acme/ledger-core/-/merge_requests/418',
} as const;

const OTHER_REPOSITORY = {
  ...MERGED,
  identity: { ...MERGED.identity, repoSlug: 'acme/payments-api' },
  url: 'https://gitlab.com/acme/payments-api/-/merge_requests/418',
} as const;

const OTHER_INSTANCE = {
  ...MERGED,
  identity: { ...MERGED.identity, host: 'https://gitlab.northwind.dev' },
  url: 'https://gitlab.northwind.dev/acme/ledger-core/-/merge_requests/418',
} as const;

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
    { name: 'a request of another provider', request: { ...MERGED, provider: 'github' } },
    { name: 'the same number in another repository', request: OTHER_REPOSITORY },
    { name: 'the same number on another GitLab', request: OTHER_INSTANCE },
  ] as const)('drops the offer when the branch shows $name', ({ request }) => {
    expect(isOfferOutdated({ proposal: PROPOSAL, request })).toBe(true);
  });

  it('keeps the offer while the repository of the request is not known', () => {
    expect(isOfferOutdated({ proposal: PROPOSAL, request: { ...MERGED, identity: null } })).toBe(
      false,
    );
  });

  it.each([
    { name: 'another repository', request: OTHER_REPOSITORY },
    { name: 'another GitLab', request: OTHER_INSTANCE },
  ])('keeps an older offer saved without its repository beside $name', ({ request }) => {
    const proposal = { ...PROPOSAL, request: { provider: 'gitlab', prNumber: 418 } as const };

    expect(isOfferOutdated({ proposal, request })).toBe(false);
  });

  it('never judges an archive offer by the request', () => {
    const proposal = { ...PROPOSAL, reason: 'archive' as const };

    expect(isOfferOutdated({ proposal, request: { ...MERGED, state: 'open' } })).toBe(false);
  });
});
