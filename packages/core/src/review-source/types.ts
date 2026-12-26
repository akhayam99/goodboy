import type { PrComment } from '@goodboy/types';
import { HOST_CAPABILITIES } from './hostCapabilities';
import type { PullRequestPort } from './pullRequestPort';

export type ReviewSourceKind = 'github' | 'gitlab' | 'bitbucket' | 'local';

export type ReviewSourceCapabilities = Readonly<{
  canReply: boolean;
  canResolve: boolean;
  canEditTitle: boolean;
  canEditBody: boolean;
  canRequestReviewers: boolean;
  canAskAgain: boolean;
  canChangeTarget: boolean;
  canSetDraft: boolean;
  canReadChecks: boolean;
  canChooseMergeMethod: boolean;
  canClose: boolean;
  canReopen: boolean;
  canCancelAutoMerge: boolean;
  canMergeWhenGreen: boolean;
  canComment: boolean;
}>;

export type ReviewSourceThread = Readonly<{
  threadId: string;
  providerThreadId: string;
  isResolved: boolean;
  comments: ReadonlyArray<PrComment>;
}>;

export type ReviewSourceReply = Readonly<{ id: string }>;

export type ReviewSourceResolution = Readonly<{ isResolved: boolean }>;

export type ReviewSourceReplyParams = Readonly<{
  providerThreadId: string;
  body: string;
}>;

export type ReviewSourceResolveParams = Readonly<{
  providerThreadId: string;
}>;

export type ReviewSourceCommitLinkParams = Readonly<{ sha: string }>;

export type ReviewSource = Readonly<{
  kind: ReviewSourceKind;
  capabilities: ReviewSourceCapabilities;
  listThreads: () => Promise<ReadonlyArray<ReviewSourceThread>>;
  reply: (params: ReviewSourceReplyParams) => Promise<ReviewSourceReply>;
  resolve: (params: ReviewSourceResolveParams) => Promise<ReviewSourceResolution>;
  readRemoteHead: () => Promise<string | null>;
  commitLink: (params: ReviewSourceCommitLinkParams) => string | null;
  pullRequest: PullRequestPort | null;
}>;

export const REVIEW_SOURCE_LABEL = {
  github: HOST_CAPABILITIES.github.label,
  gitlab: HOST_CAPABILITIES.gitlab.label,
  bitbucket: HOST_CAPABILITIES.bitbucket.label,
  local: 'this machine',
} as const satisfies Readonly<Record<ReviewSourceKind, string>>;

const NO_PULL_REQUEST_WRITES = {
  canEditTitle: false,
  canEditBody: false,
  canRequestReviewers: false,
  canAskAgain: false,
  canChangeTarget: false,
  canSetDraft: false,
  canReadChecks: false,
  canChooseMergeMethod: false,
  canClose: false,
  canReopen: false,
  canCancelAutoMerge: false,
  canMergeWhenGreen: false,
  canComment: false,
} as const;

export const REVIEW_SOURCE_CAPABILITIES = {
  github: {
    canReply: true,
    canResolve: true,
    canEditTitle: true,
    canEditBody: true,
    canRequestReviewers: true,
    canAskAgain: true,
    canChangeTarget: true,
    canSetDraft: true,
    canReadChecks: true,
    canChooseMergeMethod: true,
    canClose: true,
    canReopen: true,
    canCancelAutoMerge: true,
    canMergeWhenGreen: true,
    canComment: true,
  },
  gitlab: {
    canReply: true,
    canResolve: true,
    canEditTitle: true,
    canEditBody: true,
    canRequestReviewers: true,
    canAskAgain: false,
    canChangeTarget: true,
    canSetDraft: true,
    canReadChecks: true,
    canChooseMergeMethod: true,
    canClose: true,
    canReopen: true,
    canCancelAutoMerge: true,
    canMergeWhenGreen: false,
    canComment: true,
  },
  bitbucket: {
    canReply: true,
    canResolve: false,
    canEditTitle: true,
    canEditBody: true,
    canRequestReviewers: true,
    canAskAgain: false,
    canChangeTarget: false,
    canSetDraft: false,
    canReadChecks: true,
    canChooseMergeMethod: true,
    canClose: true,
    canReopen: false,
    canCancelAutoMerge: false,
    canMergeWhenGreen: false,
    canComment: true,
  },
  local: { canReply: false, canResolve: true, ...NO_PULL_REQUEST_WRITES },
} as const satisfies Readonly<Record<ReviewSourceKind, ReviewSourceCapabilities>>;
