import type { RefObject } from 'react';
import type { OpenQuestion } from '@goodboy/types';
import { JumpToLatest } from '../JumpToLatest';
import { useOffscreenPushAsk } from '../useOffscreenPushAsk';
import { PushWaitingPill } from './PushWaitingPill';
import { QuestionWaitingPill } from './QuestionWaitingPill';

type Props = {
  readonly scrollerRef: RefObject<HTMLElement | null>;
  readonly waitingHere: ReadonlyArray<OpenQuestion>;
  readonly isAskInDock: boolean;
  readonly isPinned: boolean;
  readonly isStepsOnly: boolean;
  readonly isBehind: boolean;
  readonly onSuspendAnchor: () => void;
  readonly onJump: () => void;
};

export const TranscriptFloats = ({
  scrollerRef,
  waitingHere,
  isAskInDock,
  isPinned,
  isStepsOnly,
  isBehind,
  onSuspendAnchor,
  onJump,
}: Props) => {
  const pushAsk = useOffscreenPushAsk({ scrollerRef });
  const question = waitingHere[0];
  const isQuestionShown = !isAskInDock && !isPinned && !isStepsOnly && question !== undefined;
  const isPushShown = pushAsk !== null && !isQuestionShown && !isStepsOnly;
  return (
    <>
      {isQuestionShown ? (
        <QuestionWaitingPill count={waitingHere.length} questionId={question.id} />
      ) : null}
      {isPushShown ? <PushWaitingPill ask={pushAsk} scroller={scrollerRef.current} /> : null}
      <JumpToLatest
        isVisible={isBehind && !isPushShown && (isAskInDock || waitingHere.length === 0)}
        onJump={() => {
          onSuspendAnchor();
          onJump();
        }}
      />
    </>
  );
};
