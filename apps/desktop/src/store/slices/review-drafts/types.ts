import type { MountId, PrReviewDraft, SessionId, Workspace } from '@goodboy/types';
import type { SessionRepo } from '../worktrees/resolveSessionRepo';
import type { ReviewTarget } from './resolveReviewTarget';

export type PublishPrReviewVerdict = 'comment' | 'approve' | 'request_changes';

export type PublishPrReviewOpts = {
  readonly verdict: PublishPrReviewVerdict;
  readonly body: string;
  readonly target: ReviewTarget;
  readonly mountId: MountId | null;
};

export type PublishPrReviewResult = {
  readonly published: number;
  readonly stale: ReadonlyArray<PrReviewDraft>;
  readonly failed: ReadonlyArray<{ readonly draft: PrReviewDraft; readonly error: string }>;
  readonly mismatched: ReadonlyArray<PrReviewDraft>;
};

export type ReviewToSend = {
  readonly workspace: Workspace;
  readonly repo: SessionRepo;
  readonly drafts: ReadonlyArray<PrReviewDraft>;
  readonly mismatched: ReadonlyArray<PrReviewDraft>;
};

export type SendPrReviewParams = {
  readonly sessionId: SessionId;
  readonly opts: PublishPrReviewOpts;
  readonly review: ReviewToSend;
};

export type { GetFn, SetFn } from '../../slice-types';
