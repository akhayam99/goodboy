import type { ResolveVerdictKind } from '@goodboy/types';
import type { ThreadGitFacts } from '../../../../../store/slices/resolve/threadGitState';
import type { ReviewGitKind } from './reviewSceneTable';

type Params = {
  readonly git: ReviewGitKind;
  readonly verdict: ResolveVerdictKind | null;
};

const SHA = 'e37b92c05a1f8d4e6b27c90a3f5d81e402b7c96a';

const LOCAL: ThreadGitFacts = {
  gitState: 'local',
  onOrigin: null,
  elsewhere: null,
  missing: null,
  folded: null,
  userReply: null,
  verdict: null,
};

const FACTS: Readonly<Record<ReviewGitKind, ThreadGitFacts>> = {
  onOrigin: {
    ...LOCAL,
    gitState: 'on_origin',
    onOrigin: { sha: SHA, branch: 'nw/webhook-retry' },
  },
  replied: {
    ...LOCAL,
    userReply: { commentId: 'comment-own-reply', createdAtMs: Date.UTC(2026, 11, 15, 10, 30) },
  },
  elsewhere: {
    ...LOCAL,
    gitState: 'fixed_elsewhere',
    elsewhere: {
      sha: SHA,
      author: 'Robin Hale',
      handle: 'robin-h',
      subject: 'fix(webhooks): cap the retries',
      committedAt: Date.UTC(2026, 11, 15, 10, 0),
      path: 'src/webhooks/retryPolicy.ts',
      line: 42,
      origin: 'commit',
    },
  },
  missing: {
    ...LOCAL,
    gitState: 'missing',
    missing: { sha: SHA, wasPushed: false, isPathGone: false },
  },
};

export const reviewGitFactsOf = ({ git, verdict }: Params): ThreadGitFacts => ({
  ...FACTS[git],
  verdict:
    verdict === null
      ? null
      : {
          kind: verdict,
          evidence: 'The retry loop is still uncapped on this branch.',
          sha: null,
          checkedAt: Date.UTC(2026, 11, 15, 10, 45),
        },
});
