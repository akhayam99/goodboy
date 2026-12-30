import { cn } from '@goodboy/ui';
import { useEffect, useRef, useState, type Ref } from 'react';
import { useAppStore } from '../../../../store';
import { ToolDoor } from '../../../connect/ToolDoor';
import { SlackThreadDraft } from '../../../integrations/slack/SlackThreadDetail/SlackThreadDraft';
import { slackActOfFix } from '../../../integrations/slack/slackActOfFix';
import { slackKeyLimitOf } from '../../../integrations/slack/slackKeyLimitOf';
import type {
  SlackKeyFix,
  SlackMendParams,
  SlackRefusal,
} from '../../../integrations/slack/slackRefusalTypes';
import { useSlackDraft } from '../../../integrations/slack/useSlackDraft';
import { mailReaderOf } from '../../../mail/work/mailReaderOf';
import { useOpenInSlack } from '../../hooks/useOpenInSlack';
import type { TeamSpot } from '../../view/teamSpotOf';
import type { TeamThreadText } from '../../work/teamChatTypes';
import { TeamRefusedReaction } from './TeamRefusedReaction';
import { TeamReplyForm } from './TeamReplyForm';

type Props = TeamThreadText & {
  readonly spot: TeamSpot;
  readonly isWholeRead: boolean;
  readonly isFormOpen: boolean;
  readonly isAskShown: boolean;
  readonly replyAsks: number;
  readonly focusAsks: number;
  readonly askRef: Ref<HTMLButtonElement>;
  readonly refusedReaction: SlackRefusal | null;
  readonly onAsk: () => void;
  readonly onMend: () => void;
  readonly onDraftAsked: () => void;
  readonly onMended: () => void;
  readonly onSent: () => void;
};

export const TeamPlace = ({
  workspaceId,
  thread,
  spot,
  messages,
  words,
  isWholeRead,
  isFormOpen,
  isAskShown,
  replyAsks,
  focusAsks,
  askRef,
  refusedReaction,
  onAsk,
  onMend,
  onDraftAsked,
  onMended,
  onSent,
}: Props) => {
  const { channelId, threadTs } = thread;
  const draft = useSlackDraft({ workspaceId, channelId, threadTs });
  const keyLimit = useAppStore((state) =>
    slackKeyLimitOf({ rights: state.teamFeeds[workspaceId]?.reach.rights ?? null }),
  );
  const openInSlack = useOpenInSlack({ workspaceId, thread });
  const [mending, setMending] = useState<SlackKeyFix | null>(null);
  const isMending = mending !== null;
  const mend = ({ fix }: SlackMendParams): void => {
    if (isFormOpen) {
      onMend();
    }
    setMending(fix);
  };
  const mendNow = useRef(mend);
  mendNow.current = mend;
  const isKeyLimited = useRef(keyLimit !== null);
  isKeyLimited.current = keyLimit !== null;

  useEffect(() => {
    if (replyAsks > 0 && isKeyLimited.current) {
      mendNow.current({ fix: 'let-it-reply' });
    }
  }, [replyAsks]);
  useEffect(() => {
    if (isFormOpen) {
      setMending(null);
    }
  }, [isFormOpen]);

  const finishMending = (): void => {
    onMended();
    setMending(null);
  };

  return (
    <section aria-label="Reply" className="flex w-full min-w-0 max-w-150 flex-col gap-tight">
      {draft === null ? null : (
        <SlackThreadDraft key={draft.id} draft={draft} isLimitShown={keyLimit !== null} />
      )}
      {mending === null ? (
        <TeamRefusedReaction refusal={refusedReaction} onMend={mend} onOpen={openInSlack} />
      ) : (
        <div className="flex min-w-0 flex-col rounded-lg border border-border-soft bg-elevated p-default">
          <ToolDoor
            workspaceId={workspaceId}
            tool="slack"
            need="write"
            act={slackActOfFix({ fix: mending })}
            onDone={finishMending}
            onClose={() => setMending(null)}
          />
        </div>
      )}
      <div className={cn('min-w-0 flex-col', isMending ? 'hidden' : 'flex')}>
        <TeamReplyForm
          workspaceId={workspaceId}
          thread={thread}
          messages={messages}
          words={words}
          spot={spot}
          canDraft={isWholeRead && mailReaderOf({ workspaceId }) !== null}
          keyLimit={keyLimit}
          isHidden={isMending}
          isCalm={isFormOpen || draft !== null}
          isAskShown={isAskShown}
          focusAsks={focusAsks}
          askRef={askRef}
          onAsk={onAsk}
          onDraftAsked={onDraftAsked}
          onMend={mend}
          onSent={onSent}
        />
      </div>
    </section>
  );
};
