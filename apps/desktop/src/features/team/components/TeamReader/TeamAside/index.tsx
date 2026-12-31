import { ScrollFade, useEscapeLayer } from '@goodboy/ui';
import { useEffect } from 'react';
import { useAppStore } from '../../../../../store';
import { teamThreadKeyOf } from '../../../../../store/slices/team/teamThreadKeyOf';
import type { TaskShareParams } from '../../../../tracker-create/trackerCreateTypes';
import { isThreadBusy } from '../../../bug/isThreadBusy';
import { useAnswersSeen } from '../../../hooks/useAnswersSeen';
import { useAsideScroll } from '../../../hooks/useAsideScroll';
import { useThreadQuestions } from '../../../hooks/useThreadQuestions';
import { useThreadSessions } from '../../../hooks/useThreadSessions';
import type { TeamSpot } from '../../../view/teamSpotOf';
import { NO_THREAD_READER } from '../../../work/NO_THREAD_READER';
import type { TeamThreadText } from '../../../work/teamChatTypes';
import { TEAM_ANSWER_MARKS } from '../../TEAM_ANSWER_MARKS';
import { TeamAsideField } from './TeamAsideField';
import { TeamAsideHead } from './TeamAsideHead';
import { TeamAsideLook } from './TeamAsideLook';
import { TeamAsideMore } from './TeamAsideMore';
import { TeamAsideSheet } from './TeamAsideSheet';
import { TeamAsideTurn } from './TeamAsideTurn';
import { TeamAsideVerbs } from './TeamAsideVerbs';
import type { TeamSheet, TeamVerbKey } from './teamSheetTypes';

type DraftParams = { readonly turnId: string };

type SheetParams = {
  readonly sheet: TeamSheet | null;
  readonly turnId?: string | null;
};

type PickParams = { readonly verb: TeamVerbKey };

type Props = TeamThreadText & {
  readonly spot: TeamSpot;
  readonly isShown: boolean;
  readonly isWholeRead: boolean;
  readonly canLook: boolean;
  readonly sheet: TeamSheet | null;
  readonly sheetTurnId: string | null;
  readonly onSheet: (params: SheetParams) => void;
  readonly onLook: () => void;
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
  canLook,
  sheet: askedSheet,
  sheetTurnId,
  onSheet,
  onLook,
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

  const verbs: ReadonlyArray<TeamVerbKey> = isWholeRead
    ? [
        ...(canLook && canAsk ? (['look'] as const) : []),
        'task',
        ...(spot.isTalk || isUnlinked ? (['session'] as const) : []),
        ...(isUnlinked && hasSessions ? (['link'] as const) : []),
      ]
    : [];
  const pick = ({ verb }: PickParams): void =>
    verb === 'look' ? onLook() : onSheet({ sheet: verb });
  const isEmpty = turns.length === 0;
  const newest = turns.at(-1);
  const isAnswered = newest?.status === 'done' && newest.check?.status !== 'running';
  const analysis = newest?.status === 'done' && newest.look?.finding != null ? newest.look : null;
  const offeredAbove: ReadonlyArray<TeamVerbKey> = [
    'look',
    ...(analysis?.task === null ? (['task'] as const) : []),
    ...(analysis?.sessionId === null ? (['session'] as const) : []),
  ];
  const besideField = verbs.filter((verb) => !offeredAbove.includes(verb));
  const isWaiting = newest?.look?.stage === 'offered';
  const ended = isWaiting ? TEAM_ANSWER_MARKS['look-waiting'].label : 'Answer ready';

  return (
    <>
      <TeamAsideHead
        backLabel={spot.label}
        canClear={!isEmpty && sheet === null}
        onClear={chat.clear}
        onClose={onClose}
      />
      <span role="status" className="sr-only">
        {isAnswered ? ended : ''}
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
              {turns.map((turn) =>
                turn.look === null ? (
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
                ) : (
                  <TeamAsideLook
                    key={turn.id}
                    workspaceId={workspaceId}
                    thread={thread}
                    turn={turn}
                    look={turn.look}
                    isPublic={spot.kind === 'public'}
                    canDraft={isWholeRead && reader !== null && !isReplyHeld}
                    canStart={canAsk && !isThreadBusy({ turns })}
                    canOpenSheet={isWholeRead && sheet === null}
                    onLook={onLook}
                    onSheet={onSheet}
                    onDraft={() => onDraft({ turnId: turn.id })}
                  />
                ),
              )}
            </ol>
          )}
          {isEmpty && sheet === null ? <TeamAsideVerbs verbs={verbs} onPick={pick} /> : null}
          {sheet === null ? null : (
            <div ref={formRef} onFocus={onFormFocus} className="flex min-w-0 flex-col">
              <TeamAsideSheet
                key={`${sheet}:${sheetTurnId}`}
                workspaceId={workspaceId}
                thread={thread}
                messages={messages}
                words={words}
                sheet={sheet}
                turnId={sheetTurnId}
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
              more={isEmpty ? null : <TeamAsideMore verbs={besideField} onPick={pick} />}
              onWrite={chat.write}
              onAsk={() => chat.ask({ asked: question })}
            />
          )}
        </div>
      ) : null}
    </>
  );
};
