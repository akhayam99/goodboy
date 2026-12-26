import type { PullRequestComment } from '@goodboy/core/review-source';
import { untrustedBlock } from '@goodboy/core/untrustedBlock';
import { revealInvisible } from './revealInvisible';

type Params = {
  readonly comment: Pick<PullRequestComment, 'author' | 'body'>;
  readonly request: string;
};

export const commentRunTextOf = ({ comment, request }: Params): string =>
  [
    `Look into this comment on ${request} and tell me what you find.`,
    untrustedBlock({
      source: `a comment on ${request}`,
      text: revealInvisible({ text: `From: ${comment.author.login}\n\n${comment.body}` }),
    }),
  ].join('\n\n');
