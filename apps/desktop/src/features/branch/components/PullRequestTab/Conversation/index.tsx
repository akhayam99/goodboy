import { useMemo, useState } from 'react';
import {
  REVIEW_SOURCE_CAPABILITIES,
  REVIEW_SOURCE_LABEL,
  hostRowOf,
  type PullRequestComment,
} from '@goodboy/core/review-source';
import { Button, Notice } from '@goodboy/ui';
import type { MountId, PullRequestHost, PullRequestState, Session } from '@goodboy/types';
import { NAMES } from '../../../../../shared/utils/names';
import { useNow } from '../../../../../shared/hooks/useNow';
import type { ActivityItem } from '../../../../../shared/components/PullRequestActivity/activityItem';
import { useAppStore } from '../../../../../store';
import { conversationCommentsOf } from '../../../../../store/slices/pull-request-view/conversation/conversationCommentsOf';
import { conversationOf } from '../../../../../store/slices/pull-request-view/conversation/conversationOf';
import type { ConversationDraft } from '../../../../../store/slices/pull-request-view/conversation/state';
import { viewerLoginOf } from '../../../../../store/slices/pull-request-view/conversation/viewerLoginOf';
import { openStartRun } from '../../../../session/startRun/openStartRun';
import { useConversationReads } from '../../../hooks/useConversationReads';
import { CommentCard } from './CommentCard';
import { ConversationBox } from './ConversationBox';
import { commentRunTextOf } from './commentRunTextOf';
import { conversationItemsOf } from './conversationItemsOf';
import { EventsRow } from './EventsRow';

type Props = {
  readonly session: Session;
  readonly mountId: MountId;
  readonly host: PullRequestHost;
  readonly pr: Pick<PullRequestState, 'number' | 'state' | 'baseBranch'>;
  readonly activity: ReadonlyArray<ActivityItem>;
  readonly isOffline: boolean;
  readonly onOpenComments: () => void;
  readonly onOpenChecks: () => void;
};

type CommentParams = {
  readonly comment: PullRequestComment;
};

type DraftParams = {
  readonly draft: ConversationDraft;
};

const SHOWN = 30;

export const Conversation = ({
  session,
  mountId,
  host,
  pr,
  activity,
  isOffline,
  onOpenComments,
  onOpenChecks,
}: Props) => {
  const sessionId = session.id;
  const prNumber = pr.number;
  const target = { sessionId, mountId, prNumber };
  const now = useNow(60_000);
  const conversation = useAppStore((state) => conversationOf({ state, mountId, prNumber }));
  const viewer = useAppStore((state) => viewerLoginOf({ state, sessionId, mountId }));
  const loadConversation = useAppStore((state) => state.loadConversation);
  const setConversationDraft = useAppStore((state) => state.setConversationDraft);
  const sendConversationComment = useAppStore((state) => state.sendConversationComment);
  const [isAllShown, setIsAllShown] = useState(false);
  const [focusToken, setFocusToken] = useState(0);
  const { comments: read, sent, draft, send, error, isLoading } = conversation;
  const comments = useMemo(
    () => conversationCommentsOf({ conversation: { comments: read, sent } }),
    [read, sent],
  );
  const newIds = useConversationReads({
    ...target,
    comments: read === null ? null : comments,
    viewer,
  });
  const items = useMemo(
    () =>
      conversationItemsOf({
        activity,
        comments,
        sentIds: new Set(sent.map((comment) => comment.id)),
      }),
    [activity, comments, sent],
  );
  const { nouns, commentReply } = hostRowOf({ host });
  const numberLabel = `${nouns.numberPrefix}${prNumber}`;
  const canWrite =
    REVIEW_SOURCE_CAPABILITIES[host].canComment && pr.state !== 'closed' && !isOffline;
  const older = isAllShown ? 0 : Math.max(items.length - SHOWN, 0);

  const change = ({ draft: next }: DraftParams): void =>
    setConversationDraft({ ...target, draft: next });
  const reply = ({ comment }: CommentParams): void => {
    const { login } = comment.author;
    change({
      draft:
        commentReply === 'mention'
          ? { text: `@${login} ${draft.text}`, reply: null }
          : { text: draft.text, reply: { to: comment.replyTo, login } },
    });
    setFocusToken((token) => token + 1);
  };
  const startRun = ({ comment }: CommentParams): void =>
    openStartRun({
      sessionId,
      mountId,
      text: commentRunTextOf({ comment, request: `${nouns.long} ${numberLabel}` }),
    });

  return (
    <section aria-label="Conversation" className="flex min-w-0 flex-col gap-default">
      <h2 className="text-ui text-muted-foreground">Conversation</h2>
      {error === null ? null : (
        <Notice
          tone="warning"
          placement="inline"
          title="Couldn't read the comments"
          body={error}
          actions={
            <Button
              size="sm"
              variant="secondary"
              isBusy={isLoading}
              onClick={() => void loadConversation(target)}
            >
              {NAMES.retry}
            </Button>
          }
        />
      )}
      {older === 0 ? null : (
        <Button size="sm" variant="ghost" onClick={() => setIsAllShown(true)}>
          {`Show ${older} older`}
        </Button>
      )}
      <ol className="flex min-w-0 flex-col gap-default">
        {items.slice(older).map((item) => (
          <li key={item.key} className="min-w-0">
            {item.kind === 'comment' ? (
              <CommentCard
                comment={item.comment}
                isSent={item.isSent}
                isNew={newIds.has(item.comment.id)}
                now={now}
                workspaceId={session.workspaceId}
                onReply={canWrite ? reply : null}
                onStartRun={startRun}
              />
            ) : (
              <EventsRow
                events={item.events}
                at={item.at}
                now={now}
                nouns={nouns}
                baseBranch={pr.baseBranch}
                workspaceId={session.workspaceId}
                onOpenComments={onOpenComments}
                onOpenChecks={onOpenChecks}
              />
            )}
          </li>
        ))}
      </ol>
      {canWrite ? (
        <ConversationBox
          numberLabel={numberLabel}
          hostName={REVIEW_SOURCE_LABEL[host]}
          viewer={viewer}
          draft={draft}
          send={send}
          focusToken={focusToken}
          onChange={change}
          onSend={() => void sendConversationComment(target)}
        />
      ) : null}
    </section>
  );
};
