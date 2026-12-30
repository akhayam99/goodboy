import { Button, SkeletonText } from '@goodboy/ui';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { DockAsk } from '../../../../shared/dock/DockAsk';
import { DockChat } from '../../../../shared/dock/DockChat';
import { DockFrame } from '../../../../shared/dock/DockFrame';
import { focusedElement } from '../../../../shared/utils/focusedElement';
import { NAMES } from '../../../../shared/utils/names';
import { useAppStore } from '../../../../store';
import { teamThreadKeyOf } from '../../../../store/slices/team/teamThreadKeyOf';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import { LaunchSessionPopover } from '../../../inbox/LaunchSessionPopover';
import { LinkedSessionButtons } from '../../../inbox/LinkedSessionButtons';
import { LinkToSessionPicker } from '../../../inbox/LinkToSessionPicker';
import { SlackThreadDraft } from '../../../integrations/slack/SlackThreadDetail/SlackThreadDraft';
import { useSlackDraft } from '../../../integrations/slack/useSlackDraft';
import { slackActOfFix } from '../../../integrations/slack/slackActOfFix';
import { slackKeyLimitOf } from '../../../integrations/slack/slackKeyLimitOf';
import type {
  SlackKeyFix,
  SlackMendParams,
  SlackRefusal,
} from '../../../integrations/slack/slackRefusalTypes';
import { ToolDoor } from '../../../connect/ToolDoor';
import type { TaskShareParams } from '../../../tracker-create/trackerCreateTypes';
import { useOpenInSlack } from '../../hooks/useOpenInSlack';
import { useTeamDock } from '../../hooks/useTeamDock';
import { useThreadSessions } from '../../hooks/useThreadSessions';
import { teamLaunchSpecOf } from '../../session/teamLaunchSpecOf';
import type { TeamSpot } from '../../view/teamSpotOf';
import { NO_THREAD_READER } from '../../work/NO_THREAD_READER';
import type { TeamThreadText } from '../../work/teamChatTypes';
import { LazyTeamTaskSheet } from './LazyTeamTaskSheet';
import { TeamDockReply } from './TeamDockReply';
import { TeamRefusedReaction } from './TeamRefusedReaction';
import { TeamReplyForm } from './TeamReplyForm';

type Props = TeamThreadText & {
  readonly spot: TeamSpot;
  readonly isWholeRead: boolean;
  readonly replyAsks: number;
  readonly refusedReaction: SlackRefusal | null;
  readonly onMended: () => void;
  readonly onSent: () => void;
};

const NOTHING = (): void => undefined;

export const TeamDock = ({
  workspaceId,
  thread,
  spot,
  messages,
  words,
  isWholeRead,
  replyAsks,
  refusedReaction,
  onMended,
  onSent,
}: Props) => {
  const { channelId, threadTs } = thread;
  const key = teamThreadKeyOf({ workspaceId, channelId, threadTs });
  const step = useAppStore((state) => state.teamReplies[key]?.step ?? null);
  const isAsked = useAppStore((state) => state.teamAsks[workspaceId]?.key === key);
  const draft = useSlackDraft({ workspaceId, channelId, threadTs });
  const sessionIds = useThreadSessions({ workspaceId, thread });
  const dock = useTeamDock({ workspaceId, thread, messages, words });
  const keyLimit = useAppStore((state) =>
    slackKeyLimitOf({ rights: state.teamFeeds[workspaceId]?.reach.rights ?? null }),
  );
  const openInSlack = useOpenInSlack({ workspaceId, thread });
  const isAskedToReply = replyAsks > 0;
  const [isWriting, setIsWriting] = useState(
    step !== null || (isAskedToReply && keyLimit === null),
  );
  const [mending, setMending] = useState<SlackKeyFix | null>(
    isAskedToReply && keyLimit !== null ? 'let-it-reply' : null,
  );
  const [isTaskOpen, setIsTaskOpen] = useState(false);
  const [seenAsks, setSeenAsks] = useState(replyAsks);
  const [lastStep, setLastStep] = useState(step);
  const replyButtonRef = useRef<HTMLButtonElement>(null);
  const isMending = mending !== null;
  const isResting = !isWriting && !isTaskOpen && !isMending;
  const wasResting = useRef(isResting);
  if (replyAsks !== seenAsks) {
    setSeenAsks(replyAsks);
    if (isAskedToReply && keyLimit === null) {
      setIsWriting(true);
    }
    if (isAskedToReply && keyLimit !== null) {
      setMending('let-it-reply');
    }
  }
  if (step !== lastStep) {
    setLastStep(step);
    if (lastStep === 'sending' && step === null) {
      setIsWriting(false);
    }
    if (step === 'refused' || step === 'unsure') {
      setIsWriting(true);
    }
  }

  useEffect(() => {
    if (isResting && !wasResting.current && focusedElement() === null) {
      replyButtonRef.current?.focus();
    }
    wasResting.current = isResting;
  }, [isResting]);

  const canDraft = isWholeRead && dock.reader !== null;
  if (isAsked && canDraft && !isWriting) {
    setIsWriting(true);
  }

  const closeForm = (): void => setIsWriting(false);
  const mend = ({ fix }: SlackMendParams): void => setMending(fix);
  const finishMending = (): void => {
    onMended();
    setMending(null);
    if (mending === 'let-it-reply') {
      setIsWriting(true);
    }
  };
  const openTask = (): void => {
    dock.foldChat();
    setIsTaskOpen(true);
  };
  const share = ({ text }: TaskShareParams): void => {
    const { teamReplies, writeTeamReply } = useAppStore.getState();
    const typed = teamReplies[key]?.text.trimEnd() ?? '';
    writeTeamReply({
      workspaceId,
      channelId,
      threadTs,
      text: typed === '' ? text : `${typed}\n${text}`,
    });
    setIsTaskOpen(false);
    setIsWriting(true);
  };
  const hasQuestion = dock.reader !== null && isWholeRead && dock.question.trim() !== '';
  const spec = useMemo(
    () => teamLaunchSpecOf({ thread, spot, messages, words }),
    [thread, spot, messages, words],
  );

  return (
    <DockFrame error={null} className="@max-[320px]:p-tight">
      {draft === null ? null : (
        <SlackThreadDraft key={draft.id} draft={draft} isLimitShown={keyLimit !== null} />
      )}
      <DockChat
        state={dock}
        label="Questions about this thread"
        readingLabel="Reading the thread"
        stopIntent={actionIntentOf({ verb: NAMES.stop })}
      />
      {!isResting || !isWholeRead ? null : (
        <DockAsk state={dock} label="Ask about this thread" noReader={NO_THREAD_READER} />
      )}
      {isTaskOpen ? (
        <div className={isWriting || isMending ? 'hidden' : 'contents'}>
          <Suspense fallback={<SkeletonText lines={3} label="Opening the task" />}>
            <LazyTeamTaskSheet
              workspaceId={workspaceId}
              thread={thread}
              messages={messages}
              words={words}
              onClose={() => setIsTaskOpen(false)}
              onMade={({ task }) =>
                useAppStore.getState().noteTeamTask({ workspaceId, channelId, threadTs, task })
              }
              onShare={share}
            />
          </Suspense>
        </div>
      ) : null}
      {mending !== null ? (
        <ToolDoor
          workspaceId={workspaceId}
          tool="slack"
          need="write"
          act={slackActOfFix({ fix: mending })}
          onDone={finishMending}
          onClose={() => setMending(null)}
        />
      ) : null}
      {isMending ? null : (
        <TeamRefusedReaction refusal={refusedReaction} onMend={mend} onOpen={openInSlack} />
      )}
      {isWriting ? (
        <div className={isMending ? 'hidden' : 'contents'}>
          <TeamReplyForm
            key={replyAsks}
            workspaceId={workspaceId}
            thread={thread}
            messages={messages}
            words={words}
            spot={spot}
            canDraft={canDraft}
            keyLimit={keyLimit}
            isHidden={isMending}
            onMend={mend}
            onDrafted={dock.foldChat}
            onClose={closeForm}
            onSent={onSent}
          />
        </div>
      ) : null}
      {isResting ? (
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-tight">
          <div className="flex min-w-0 grow flex-wrap items-center gap-tight">
            {sessionIds.length > 0 ? (
              <LinkedSessionButtons sessionIds={sessionIds} onOpened={NOTHING} />
            ) : null}
            {isWholeRead && (spot.isTalk || sessionIds.length === 0) ? (
              <LaunchSessionPopover
                workspaceId={workspaceId}
                spec={spec}
                label="Start a session"
                openRequest={0}
                onLaunched={NOTHING}
                look="dock"
              />
            ) : null}
            {isWholeRead && sessionIds.length === 0 ? (
              <LinkToSessionPicker workspaceId={workspaceId} task={spec.externalTask} />
            ) : null}
            {isWholeRead ? (
              <Button
                size="sm"
                variant="secondary"
                className="min-w-0 max-w-full"
                onClick={openTask}
              >
                <span className="min-w-0 truncate">Create a task</span>
              </Button>
            ) : null}
          </div>
          <TeamDockReply
            ref={replyButtonRef}
            keyLimit={keyLimit}
            variant={hasQuestion ? 'secondary' : 'primary'}
            onReply={() => setIsWriting(true)}
            onMend={mend}
            onOpen={openInSlack}
          />
        </div>
      ) : null}
    </DockFrame>
  );
};
