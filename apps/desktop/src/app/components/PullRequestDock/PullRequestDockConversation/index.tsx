import { EmptyLine, SectionLabel } from '@goodboy/ui';
import type { PrComment } from '@goodboy/types';
import { Person } from '../../../../shared/components/Person';

type Props = {
  readonly comments: ReadonlyArray<PrComment>;
  readonly isHostRead: boolean;
};

export const PullRequestDockConversation = ({ comments, isHostRead }: Props) => {
  const heads = comments.filter((comment) => comment.inReplyToId === undefined);
  const open = heads.filter((comment) => comment.resolved !== true).length;
  return (
    <section
      aria-label="Conversation"
      data-pr-dock-conversation=""
      className="flex flex-col gap-tight"
    >
      <SectionLabel
        label="Conversation"
        count={heads.length === 0 ? undefined : `${open} open`}
        headingLevel={3}
      />
      {!isHostRead ? (
        <EmptyLine>Open the full page to read the conversation.</EmptyLine>
      ) : heads.length === 0 ? (
        <EmptyLine>No comments yet.</EmptyLine>
      ) : (
        <ul className="flex flex-col gap-tight">
          {heads.map((comment) => (
            <li
              key={comment.id}
              className="flex min-w-0 flex-col gap-0.5 rounded-md bg-subtle px-3 py-2 text-meta"
            >
              <span className="flex min-w-0 items-center gap-1 text-foreground">
                <Person login={comment.author} avatarUrl={comment.authorAvatarUrl} size="xs" />
                <span className="truncate">{comment.author}</span>
                {comment.path === undefined ? null : (
                  <span className="min-w-0 truncate text-code text-muted-foreground">
                    {comment.line === undefined ? comment.path : `${comment.path}:${comment.line}`}
                  </span>
                )}
              </span>
              <span className="line-clamp-2 text-muted-foreground">{comment.body}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};
