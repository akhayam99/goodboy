import type { PullRequestComment } from '@goodboy/core/review-source';

type Params = {
  readonly comments: ReadonlyArray<PullRequestComment>;
  readonly readAt: number | null;
  readonly viewer: string | null;
};

export const newCommentIdsOf = ({ comments, readAt, viewer }: Params): ReadonlyArray<string> =>
  readAt === null
    ? []
    : comments
        .filter(
          (comment) =>
            Date.parse(comment.createdAt) > readAt && comment.author.login.toLowerCase() !== viewer,
        )
        .map((comment) => comment.id);
