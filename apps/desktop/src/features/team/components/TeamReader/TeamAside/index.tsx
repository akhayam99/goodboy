import { ScrollFade, useEscapeLayer } from '@goodboy/ui';
import { useEffect } from 'react';
import { useAppStore } from '../../../../../store';
import { teamThreadKeyOf } from '../../../../../store/slices/team/teamThreadKeyOf';
import type { TaskShareParams } from '../../../../tracker-create/trackerCreateTypes';
import { useAnswersSeen } from '../../../hooks/useAnswersSeen';
import { useAsideScroll } from '../../../hooks/useAsideScroll';
import { useThreadQuestions } from '../../../hooks/useThreadQuestions';
import { useThreadSessions } from '../../../hooks/useThreadSessions';
import type { TeamSpot } from '../../../view/teamSpotOf';
import { NO_THREAD_READER } from '../../../work/NO_THREAD_READER';
import type { TeamThreadText } from '../../../work/teamChatTypes';
import { TeamAsideField } from './TeamAsideField';
import { TeamAsideHead } from './TeamAsideHead';
import { TeamAsideMore } from './TeamAsideMore';
import { TeamAsideSheet } from './TeamAsideSheet';
import { TeamAsideTurn } from './TeamAsideTurn';
import { TeamAsideVerbs } from './TeamAsideVerbs';
import type { TeamSheet } from './teamSheetTypes';

type DraftParams = { readonly turnId: string };

type SheetParams = { readonly sheet: TeamSheet | null };

type Props = TeamThreadText & {
  readonly spot: TeamSpot;
  readonly isShown: boolean;
  readonly isWholeRead: boolean;
  readonly sheet: TeamSheet | null;
  readonly onSheet: (params: SheetParams) => void;
  readonly onMade: () => void;
  readonly onClose: () => void;
  readonly onDraft: (params: DraftParams) => void;
  readonly onShare: (params: TaskShareParams) => void;
};

export const TeamAside = ({
  workspaceId,
  thread,
  messages,
  words,
  spot,
  isShown,
  isWholeRead,
  sheet: askedSheet,
  onSheet,
  onMade,
  onClose,
  onDraft,
  onShare,
}: Props) => {
  const { channelId, threadTs } = thread;
  const key = teamThreadKeyOf({ workspaceId, channelId, threadTs });
  const chat = useThreadQuestions({ workspaceId, thread, messages, words, isWholeRead });
  const { turns, question, canAsk, reader } = chat;
  const sessionIds = useThreadSessions({ workspaceId, thread });
  const hasSessions = useAppStore((state) =>
    state.sessions.some((session) => session.workspaceId === workspaceId),
  );
  const isReplyHeld = useAppStore((state) => {
    const step = state.teamReplies[key]?.step;
    return step === 'sending' || step === 'unsure';
  });
  const isUnlinked = sessionIds.length === 0;
  const isLinked = askedSheet === 'link' && !isUnlinked;
  const sheet = isLinked ? null : askedSheet;
  const { viewportRef, formRef, isNewestInView, onScroll, onFormFocus } = useAsideScroll({
    turns,
    sheet,
    isShown,
  });
  useEscapeLayer(onClose);
  useAnswersSeen({ workspaceId, channelId, threadTs, isShown: isShown && isNewestInView });
  useEffect(() => {
    if (isLinked) {
      onSheet({ sheet: null });
    }
  });

  const sheets: ReadonlyArray<TeamSheet> = isWholeRead
    ? [
        'task',
        ...(spot.isTalk || isUnlinked ? (['session'] as const) : []),
        ...(isUnlinked && hasSessions ? (['link'] as const) : []),
      ]
    : [];
  const isEmpty = turns.length === 0;
  const newest = turns.at(-1);
  const isAnswered = newest?.status === 'done' && newest.check?.status !== 'running';

  return (
    <>
      <TeamAsideHead
        backLabel={spot.label}
        canClear={!isEmpty && sheet === null}
        onClear={chat.clear}
        onClose={onClose}
      />
      <span role="status" className="sr-only">
        {isAnswered ? 'Answer ready' : ''}
      </span>
      <ScrollFade
        className="min-h-0 flex-1"
        viewportClassName="px-default pb-default"
        fadeFrom="elevated"
        viewportRef={viewportRef}
        onViewportScroll={onScroll}
      >
        <div className="flex min-w-0 flex-col gap-section">
          {isEmpty ? null : (
            <ol
              aria-label="Questions about this thread"
              className="flex min-w-0 flex-col gap-section"
            >
              {turns.map((turn) => (
                <TeamAsideTurn
                  key={turn.id}
                  workspaceId={workspaceId}
                  turn={turn}
                  canDraft={isWholeRead && reader !== null && !isReplyHeld}
                  canRetry={canAsk}
                  onRetry={() => chat.ask({ asked: turn.question })}
                  onStop={chat.stop}
                  onCheck={() => chat.checkCode({ turnId: turn.id })}
                  onStopCheck={() => chat.stopCheck({ turnId: turn.id })}
                  onDraft={() => onDraft({ turnId: turn.id })}
                />
              ))}
            </ol>
          )}
          {isEmpty && sheet === null ? <TeamAsideVerbs sheets={sheets} onPick={onSheet} /> : null}
          {sheet === null ? null : (
            <div ref={formRef} onFocus={onFormFocus} className="flex min-w-0 flex-col">
              <TeamAsideSheet
                key={sheet}
                workspaceId={workspaceId}
                thread={thread}
                messages={messages}
                words={words}
                sheet={sheet}
                spot={spot}
                onMade={onMade}
                onClose={() => onSheet({ sheet: null })}
                onShare={onShare}
              />
            </div>
          )}
        </div>
      </ScrollFade>
      {sheet === null ? (
        <div data-aside-ask="" className="flex min-w-0 shrink-0 flex-col px-default pb-default">
          {reader === null ? (
            <span className="min-w-0 text-ui text-muted-foreground">{NO_THREAD_READER}</span>
          ) : (
            <TeamAsideField
              question={question}
              canAsk={canAsk}
              more={isEmpty ? null : <TeamAsideMore sheets={sheets} onPick={onSheet} />}
              onWrite={chat.write}
              onAsk={() => chat.ask({ asked: question })}
            />
          )}
        </div>
      ) : null}
    </>
  );
};
