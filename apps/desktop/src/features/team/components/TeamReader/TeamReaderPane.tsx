import type { TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { cn, DrawerParkedContext, PageColumn, ScrollFade, SkeletonText } from '@goodboy/ui';
import { Suspense, useCallback, useMemo, useRef, useState } from 'react';
import { focusedElement } from '../../../../shared/utils/focusedElement';
import { useAppStore } from '../../../../store';
import { teamThreadKeyOf } from '../../../../store/slices/team/teamThreadKeyOf';
import type { TeamReactionRefusedParams } from '../../../../store/slices/team/types';
import type { SlackRefusal } from '../../../integrations/slack/slackRefusalTypes';
import type { TeamActions } from '../../hooks/useTeamActions';
import type { TeamAsideDoor } from '../../hooks/useTeamAside';
import { useTeamColumn } from '../../hooks/useTeamColumn';
import { useTeamSeen } from '../../hooks/useTeamSeen';
import { useTeamThread } from '../../hooks/useTeamThread';
import { useThreadOpenAsk } from '../../hooks/useThreadOpenAsk';
import { newestTsOf } from '../../rows/newestTsOf';
import type { TeamRow } from '../../rows/teamRowTypes';
import { TEAM_TALK } from '../../rows/TEAM_TALK';
import { teamBlocksOf } from '../../view/teamBlocksOf';
import { teamSpotOf } from '../../view/teamSpotOf';
import type { TeamWords } from '../../view/teamWordsTypes';
import { LazyTeamAside } from './LazyTeamAside';
import { TeamPlace } from './TeamPlace';
import { TeamReaderBar } from './TeamReaderBar';
import { TeamStaleLine } from './TeamStaleLine';
import { TeamThreadBlocks } from './TeamThreadBlocks';
import { TeamThreadProblem } from './TeamThreadProblem';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly thread: TeamThreadKey;
  readonly row: TeamRow | null;
  readonly words: TeamWords;
  readonly now: number;
  readonly replyAsks: number;
  readonly askAsks: number;
  readonly aside: TeamAsideDoor;
  readonly isNarrow: boolean | null;
  readonly actions: TeamActions;
  readonly onLeave: () => void;
  readonly onBack: () => void;
};

type Arrival = {
  readonly readUpToTs: string;
  readonly reasonTs: string | null;
};

const NO_MESSAGES: ReadonlyArray<never> = [];

export const TeamReaderPane = ({
  workspaceId,
  thread,
  row,
  words,
  now,
  replyAsks,
  askAsks,
  aside,
  isNarrow,
  actions,
  onLeave,
  onBack,
}: Props) => {
  const { channel, view, failure, readAgain, retry } = useTeamThread({ workspaceId, thread });
  const [isWhole, setIsWhole] = useState(false);
  const [refusedReaction, setRefusedReaction] = useState<SlackRefusal | null>(null);
  const noteRefusal = useCallback(
    ({ refusal }: TeamReactionRefusedParams): void => setRefusedReaction(refusal),
    [],
  );
  const [arrival, setArrival] = useState<Arrival | null>(null);
  if (arrival === null && row !== null) {
    setArrival({ readUpToTs: row.readUpToTs, reasonTs: row.reasonTs });
  }
  const messages = view?.messages ?? NO_MESSAGES;
  const isReadingReplies =
    view === null || (view.readToTs === null && (view.head?.replyCount ?? 0) > 0);
  const oldSince = channel === null || channel.failure === null ? null : channel.readAt;
  const shownTs = isReadingReplies
    ? null
    : newestTsOf({ times: [messages.at(-1)?.ts, view.readToTs] });
  useTeamSeen({ workspaceId, thread, shownTs: isNarrow === true && aside.isOpen ? null : shownTs });
  const blocks = useMemo(
    () =>
      teamBlocksOf({
        messages,
        reasonTs: arrival?.reasonTs ?? null,
        readUpToTs: arrival?.readUpToTs ?? null,
        isWhole,
        isTalk: thread.threadTs === TEAM_TALK,
      }),
    [messages, arrival, isWhole, thread.threadTs],
  );
  const people = new Set(messages.map(({ userId, robotName }) => userId ?? robotName));
  const spot = useMemo(
    () => teamSpotOf({ channelId: thread.channelId, words }),
    [thread.channelId, words],
  );
  const { channelId, threadTs } = thread;
  const place = { workspaceId, channelId, threadTs };
  const isWholeRead = failure === null && !isReadingReplies && messages.length > 0;
  const hasTurns = useAppStore(
    (state) => (state.teamChats[teamThreadKeyOf(place)] ?? []).length > 0,
  );
  const canAsk = isWholeRead || hasTurns;
  const articleRef = useRef<HTMLElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);
  const column = useTeamColumn({
    workspaceId,
    thread,
    aside,
    isNarrow,
    canAsk,
    replyAsks,
    askAsks,
    threadRef,
    articleRef,
  });
  const text = { workspaceId, thread, messages, words };
  useThreadOpenAsk({ ...text, isWholeRead, canAsk, aside, column });
  const finishSend = (): void => {
    const focused = focusedElement();
    if (focused === null || threadRef.current?.contains(focused) === true) {
      articleRef.current?.focus();
    }
    readAgain();
  };
  const isWholeTalk = thread.threadTs === TEAM_TALK;

  return (
    <>
      <div
        ref={threadRef}
        className={cn(
          '@container flex min-h-0 min-w-0 flex-1 flex-col',
          aside.isOpen && '@max-[720px]/team:hidden',
        )}
      >
        <TeamReaderBar
          workspaceId={workspaceId}
          thread={thread}
          row={row}
          spot={spot}
          peopleCount={people.size}
          isAsideOpen={aside.isOpen}
          actions={actions}
          onLeave={onLeave}
          onBack={onBack}
        />
        <ScrollFade edge="line" className="min-h-0 flex-1" viewportClassName="pb-default">
          <PageColumn width="measure">
            <article
              ref={articleRef}
              tabIndex={-1}
              aria-label={isWholeTalk ? `Messages with ${spot.name}` : `Thread in ${spot.label}`}
              className="flex w-full min-w-0 max-w-150 flex-col gap-default outline-none"
            >
              {failure === null ? null : (
                <TeamThreadProblem
                  workspaceId={workspaceId}
                  thread={thread}
                  failure={failure}
                  onRetry={retry}
                />
              )}
              {failure !== null || isReadingReplies || oldSince === null ? null : (
                <TeamStaleLine since={oldSince} onRetry={retry} />
              )}
              <TeamThreadBlocks
                workspaceId={workspaceId}
                thread={thread}
                blocks={blocks}
                words={words}
                now={now}
                onReacted={readAgain}
                onRefusal={noteRefusal}
                onWhole={() => setIsWhole(true)}
              />
              {isReadingReplies && failure === null ? (
                <SkeletonText lines={3} label="Reading this thread" />
              ) : null}
            </article>
          </PageColumn>
        </ScrollFade>
        {view === null ? null : (
          <PageColumn width="measure" className="flex shrink-0 flex-col pb-default">
            <TeamPlace
              workspaceId={workspaceId}
              thread={thread}
              spot={spot}
              messages={messages}
              words={words}
              isWholeRead={isWholeRead}
              isFormOpen={column.isFormOpen}
              isAskShown={!aside.isOpen && canAsk}
              replyAsks={column.mendAsks}
              focusAsks={column.replyFocus}
              askRef={column.askRef}
              refusedReaction={refusedReaction}
              onAsk={column.open}
              onMend={column.park}
              onDraftAsked={column.followDraft}
              onMended={() => setRefusedReaction(null)}
              onSent={finishSend}
            />
          </PageColumn>
        )}
      </div>
      {aside.isOpen || column.sheet !== null ? (
        <DrawerParkedContext value={!aside.isOpen}>
          <aside
            ref={column.columnRef}
            tabIndex={-1}
            aria-label="Only you see this"
            className={cn(
              '@container min-h-0 outline-none w-90 shrink-0 flex-col border-l border-border-soft bg-elevated @max-[720px]/team:w-full @max-[720px]/team:border-l-0',
              aside.isOpen ? 'flex' : 'hidden',
            )}
          >
            <Suspense
              fallback={
                <div className="p-default">
                  <SkeletonText lines={3} label="Opening your questions" />
                </div>
              }
            >
              <LazyTeamAside
                workspaceId={workspaceId}
                thread={thread}
                spot={spot}
                messages={messages}
                words={words}
                isShown={aside.isOpen}
                isWholeRead={isWholeRead}
                sheet={column.sheet}
                onSheet={column.putSheet}
                onMade={column.noteMade}
                onClose={column.close}
                onDraft={column.draftFrom}
                onShare={column.share}
              />
            </Suspense>
          </aside>
        </DrawerParkedContext>
      ) : null}
    </>
  );
};
