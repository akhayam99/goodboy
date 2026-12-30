import type { TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { Button, PageColumn, ScrollFade, SkeletonText } from '@goodboy/ui';
import { useCallback, useMemo, useState } from 'react';
import { usePressed } from '../../../../shared/hooks/usePressed';
import { countNoun } from '../../../../shared/utils/countNoun';
import { formatClock } from '../../../../shared/utils/time/formatClock';
import type { TeamReactionRefusedParams } from '../../../../store/slices/team/types';
import type { SlackRefusal } from '../../../integrations/slack/slackRefusalTypes';
import type { TeamActions } from '../../hooks/useTeamActions';
import { useTeamSeen } from '../../hooks/useTeamSeen';
import { useTeamThread } from '../../hooks/useTeamThread';
import { newestTsOf } from '../../rows/newestTsOf';
import type { TeamRow } from '../../rows/teamRowTypes';
import { TEAM_TALK } from '../../rows/TEAM_TALK';
import { teamBlocksOf } from '../../view/teamBlocksOf';
import { teamSpotOf } from '../../view/teamSpotOf';
import type { TeamWords } from '../../view/teamWordsTypes';
import { TeamDock } from './TeamDock';
import { TeamMessage } from './TeamMessage';
import { TeamReaderBar } from './TeamReaderBar';
import { TeamThreadProblem } from './TeamThreadProblem';
import { TeamThreadRule } from './TeamThreadRule';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly thread: TeamThreadKey;
  readonly row: TeamRow | null;
  readonly words: TeamWords;
  readonly now: number;
  readonly replyAsks: number;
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
  actions,
  onLeave,
  onBack,
}: Props) => {
  const { channel, view, failure, readAgain, retry } = useTeamThread({ workspaceId, thread });
  const { pressedKey, press } = usePressed();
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
  useTeamSeen({ workspaceId, thread, shownTs });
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
  const isWholeTalk = thread.threadTs === TEAM_TALK;
  const earlier = isWholeTalk
    ? { one: 'earlier message', many: 'earlier messages' }
    : { one: 'earlier reply', many: 'earlier replies' };

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <TeamReaderBar
        workspaceId={workspaceId}
        thread={thread}
        row={row}
        spot={spot}
        peopleCount={people.size}
        actions={actions}
        onLeave={onLeave}
        onBack={onBack}
      />
      <ScrollFade className="min-h-0 flex-1" viewportClassName="pb-default">
        <PageColumn width="measure">
          <article
            aria-label={isWholeTalk ? `Messages with ${spot.name}` : `Thread in ${spot.label}`}
            className="flex w-full min-w-0 max-w-150 flex-col gap-default"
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
              <div role="status" className="flex min-w-0 items-center gap-tight">
                <span className="min-w-0 truncate text-meta text-warning">
                  {`Not updated since ${formatClock({ at: oldSince })}`}
                </span>
                <Button
                  variant="quiet"
                  size="xs"
                  isBusy={pressedKey === 'retry'}
                  busyLabel="Retrying"
                  onClick={() => void press({ key: 'retry', task: retry })}
                >
                  Retry
                </Button>
              </div>
            )}
            {blocks.map((block) => {
              if (block.kind === 'message') {
                return (
                  <TeamMessage
                    key={block.message.ts}
                    workspaceId={workspaceId}
                    thread={thread}
                    message={block.message}
                    isJoined={block.isJoined}
                    words={words}
                    now={now}
                    onReacted={readAgain}
                    onRefusal={noteRefusal}
                  />
                );
              }
              return block.kind === 'new' ? (
                <TeamThreadRule key="new" label="New" tone="new" />
              ) : (
                <TeamThreadRule
                  key={`earlier-${block.key}`}
                  label={countNoun({ count: block.count, ...earlier })}
                  onOpen={() => setIsWhole(true)}
                />
              );
            })}
            {isReadingReplies && failure === null ? (
              <SkeletonText lines={3} label="Reading this thread" />
            ) : null}
          </article>
        </PageColumn>
      </ScrollFade>
      {view === null ? null : (
        <PageColumn width="measure" className="flex shrink-0 flex-col pb-default">
          <TeamDock
            workspaceId={workspaceId}
            thread={thread}
            spot={spot}
            messages={messages}
            words={words}
            isWholeRead={failure === null && !isReadingReplies && messages.length > 0}
            replyAsks={replyAsks}
            refusedReaction={refusedReaction}
            onMended={() => setRefusedReaction(null)}
            onSent={readAgain}
          />
        </PageColumn>
      )}
    </div>
  );
};
