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
import type { TaskShareParams } from '../../../tracker-create/trackerCreateTypes';
import { useTeamDock } from '../../hooks/useTeamDock';
import { useThreadSessions } from '../../hooks/useThreadSessions';
import { teamLaunchSpecOf } from '../../session/teamLaunchSpecOf';
import type { TeamSpot } from '../../view/teamSpotOf';
import { NO_THREAD_READER } from '../../work/NO_THREAD_READER';
import type { TeamThreadText } from '../../work/teamChatTypes';
import { LazyTeamTaskSheet } from './LazyTeamTaskSheet';
import { TeamReplyForm } from './TeamReplyForm';

type Props = TeamThreadText & {
  readonly spot: TeamSpot;
  readonly isWholeRead: boolean;
  readonly replyAsks: number;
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
  onSent,
}: Props) => {
  const { channelId, threadTs } = thread;
  const key = teamThreadKeyOf({ workspaceId, channelId, threadTs });
  const step = useAppStore((state) => state.teamReplies[key]?.step ?? null);
  const isAsked = useAppStore((state) => state.teamAsks[workspaceId]?.key === key);
  const draft = useSlackDraft({ workspaceId, channelId, threadTs });
  const sessionIds = useThreadSessions({ workspaceId, thread });
  const dock = useTeamDock({ workspaceId, thread, messages, words });
  const [isWriting, setIsWriting] = useState(replyAsks > 0 || step !== null);
  const [isTaskOpen, setIsTaskOpen] = useState(false);
  const [seenAsks, setSeenAsks] = useState(replyAsks);
  const [lastStep, setLastStep] = useState(step);
  const replyButtonRef = useRef<HTMLButtonElement>(null);
  const isResting = !isWriting && !isTaskOpen;
  const wasResting = useRef(isResting);
  if (replyAsks !== seenAsks) {
    setSeenAsks(replyAsks);
    if (replyAsks > 0) {
      setIsWriting(true);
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
      {draft === null ? null : <SlackThreadDraft key={draft.id} draft={draft} />}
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
        <div className={isWriting ? 'hidden' : 'contents'}>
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
      {isWriting ? (
        <TeamReplyForm
          key={replyAsks}
          workspaceId={workspaceId}
          thread={thread}
          messages={messages}
          words={words}
          spot={spot}
          canDraft={canDraft}
          onDrafted={dock.foldChat}
          onClose={closeForm}
          onSent={() => {
            closeForm();
            onSent();
          }}
        />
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
          <Button
            ref={replyButtonRef}
            size="sm"
            variant={hasQuestion ? 'secondary' : 'primary'}
            onClick={() => setIsWriting(true)}
          >
            Reply
          </Button>
        </div>
      ) : null}
    </DockFrame>
  );
};
