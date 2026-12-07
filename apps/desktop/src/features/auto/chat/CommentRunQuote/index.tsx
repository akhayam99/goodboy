import type { PrComment } from '@goodboy/types';
import { CommentBody } from '../../../../shared/components/CommentBody';
import { commentBodyOf } from '../../../resolve/commentBodyOf';
import { commentPlaceOf } from '../../../resolve/commentPlaceOf';
import { COMMENT_RUN_COPY } from '../../../resolve/commentRunCopy';

export type CommentRunQuoteItem = Readonly<{
  threadId: string;
  isNote: boolean;
  head: PrComment;
}>;

type Props = {
  readonly agentId: string;
  readonly items: ReadonlyArray<CommentRunQuoteItem>;
  readonly hostLabel: string;
};

const SINGLE_LINES = 3;
const MANY_LINES = 2;

export const CommentRunQuote = ({ agentId, items, hostLabel }: Props) => (
  <div
    role="group"
    aria-label={COMMENT_RUN_COPY.fromComments({ count: items.length })}
    data-comment-run-quote={agentId}
    className="flex min-w-0 flex-col gap-3 rounded-lg bg-subtle p-3 ring-1 ring-border-soft"
  >
    {items.map(({ threadId, isNote, head }) => {
      const place = commentPlaceOf({ path: head.path ?? null, line: head.line ?? null });
      return (
        <div
          key={threadId}
          data-comment-run-quote-item={threadId}
          className="flex min-w-0 flex-col gap-1"
        >
          <div className="flex min-w-0 items-baseline gap-2 text-meta text-muted-foreground">
            <span className="shrink-0 text-foreground">
              {isNote ? COMMENT_RUN_COPY.yourNote : head.author}
            </span>
            {place === null ? null : (
              <span className="min-w-0 truncate text-code text-faint-foreground">{place}</span>
            )}
            {head.resolved === true ? (
              <span className="shrink-0">
                {COMMENT_RUN_COPY.resolvedOn({ label: isNote ? null : hostLabel })}
              </span>
            ) : null}
          </div>
          <CommentBody
            body={commentBodyOf({ text: head.body })}
            isClamped
            clampLines={items.length > 1 ? MANY_LINES : SINGLE_LINES}
          />
        </div>
      );
    })}
  </div>
);
