import type { TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { useEffect, useRef, useState } from 'react';
import { focusedElement } from '../../../../shared/utils/focusedElement';
import { useAppStore } from '../../../../store';
import { teamThreadKeyOf } from '../../../../store/slices/team/teamThreadKeyOf';
import { LaunchSessionPopover } from '../../../inbox/LaunchSessionPopover';
import { LinkedSessionButtons } from '../../../inbox/LinkedSessionButtons';
import { LinkToSessionPicker } from '../../../inbox/LinkToSessionPicker';
import { SlackThreadDraft } from '../../../integrations/slack/SlackThreadDetail/SlackThreadDraft';
import { useSlackDraft } from '../../../integrations/slack/useSlackDraft';
import { useThreadSessions } from '../../hooks/useThreadSessions';
import type { TeamThreadMessage } from '../../rows/teamRowTypes';
import { teamLaunchSpecOf } from '../../session/teamLaunchSpecOf';
import type { TeamSpot } from '../../view/teamSpotOf';
import type { TeamWords } from '../../view/teamWordsTypes';
import { TeamReplyForm } from './TeamReplyForm';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly thread: TeamThreadKey;
  readonly spot: TeamSpot;
  readonly messages: ReadonlyArray<TeamThreadMessage>;
  readonly words: TeamWords;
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
  replyAsks,
  onSent,
}: Props) => {
  const { channelId, threadTs } = thread;
  const key = teamThreadKeyOf({ workspaceId, channelId, threadTs });
  const step = useAppStore((state) => state.teamReplies[key]?.step ?? null);
  const draft = useSlackDraft({ workspaceId, channelId, threadTs });
  const sessionIds = useThreadSessions({ workspaceId, thread });
  const [isWriting, setIsWriting] = useState(replyAsks > 0 || step !== null);
  const [seenAsks, setSeenAsks] = useState(replyAsks);
  const [lastStep, setLastStep] = useState(step);
  const replyButtonRef = useRef<HTMLButtonElement>(null);
  const wasWriting = useRef(isWriting);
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
    if (!isWriting && wasWriting.current && focusedElement() === null) {
      replyButtonRef.current?.focus();
    }
    wasWriting.current = isWriting;
  }, [isWriting]);

  const closeForm = (): void => setIsWriting(false);
  const isOpenToAgents = spot.kind === 'public';
  const spec = teamLaunchSpecOf({ thread, channelName: spot.name, messages, words });

  return (
    <section
      aria-label="Next step"
      className="flex w-full min-w-0 max-w-150 flex-col gap-tight rounded-lg border border-border-soft bg-elevated p-default @max-[320px]:p-tight"
    >
      {draft === null ? null : <SlackThreadDraft key={draft.id} draft={draft} />}
      {isWriting ? (
        <TeamReplyForm
          key={replyAsks}
          workspaceId={workspaceId}
          thread={thread}
          spot={spot}
          onClose={closeForm}
          onSent={() => {
            closeForm();
            onSent();
          }}
        />
      ) : (
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-tight">
          <div className="flex min-w-0 grow flex-wrap items-center gap-tight">
            {sessionIds.length > 0 ? (
              <LinkedSessionButtons sessionIds={sessionIds} onOpened={NOTHING} />
            ) : null}
            {sessionIds.length === 0 && isOpenToAgents ? (
              <>
                <LaunchSessionPopover
                  workspaceId={workspaceId}
                  spec={spec}
                  label="Start a session"
                  openRequest={0}
                  onLaunched={NOTHING}
                  look="dock"
                />
                <LinkToSessionPicker workspaceId={workspaceId} task={spec.externalTask} />
              </>
            ) : null}
          </div>
          <Button ref={replyButtonRef} size="sm" onClick={() => setIsWriting(true)}>
            Reply
          </Button>
        </div>
      )}
    </section>
  );
};
