import { brandId, type MountId, type PrComment, type PrDetail } from '@goodboy/types';
import { githubOf } from '../../../../../store/storyHarness';
import type { MountGithubState } from '../../../../../store/types';
import type { MountSpec } from './mountSpec';

type Params = {
  readonly spec: MountSpec;
};

type CommentParams = {
  readonly index: number;
};

const commentOf = ({ index }: CommentParams): PrComment => ({
  id: `comment-${index}`,
  author: 'robin-hale',
  authorAvatarUrl: null,
  body: 'Guard the retry before the credit is posted',
  createdAt: '2026-12-15T11:00:00.000Z',
  url: `https://example.com/northwind/pull/318#comment-${index}`,
  source: 'review',
  path: 'src/webhook.ts',
  line: 12 + index,
  resolved: false,
  threadId: `thread-${index}`,
  canResolve: true,
});

export const mountGithubFor = ({ spec }: Params): MountGithubState => {
  const base = githubOf({ title: 'Retry webhooks without double credit', headBranch: spec.branch });
  const detail: PrDetail = {
    prNumber: 318,
    comments: Array.from({ length: spec.commentCount ?? 0 }, (_, index) => commentOf({ index })),
    reviews: [],
    reviewRequests: [],
    checks: [],
  };
  const pr =
    base.pr === null || spec.request !== 'merged'
      ? base.pr
      : { ...base.pr, state: 'merged' as const, mergeable: null };
  return {
    ...base,
    pr,
    detail,
    mountId: brandId<MountId>({ value: spec.id }),
    projectId: spec.project.id,
    revision: 1,
    repository: `northwind/${spec.project.name}`,
    host: 'github.com',
    branch: spec.branch,
    prs: pr === null ? [] : [pr],
    links: [],
  };
};
