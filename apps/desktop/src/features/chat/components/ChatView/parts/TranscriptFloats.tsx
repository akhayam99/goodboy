import { useContext, type RefObject } from 'react';
import type { OpenQuestion } from '@goodboy/types';
import type { DecisionDesk } from '../../../../decisions/decisionDesk';
import { DecisionListContext } from '../../../../decisions/decisionListContext';
import { DecisionHook, useDecisionOffscreen } from '../../../../decisions/decisionSurfaces';
import { ConversationColumn } from '../../ConversationColumn';
import { JumpToLatest } from '../JumpToLatest';
import { QuestionWaitingPill } from './QuestionWaitingPill';

type Props = {
  readonly desk: DecisionDesk;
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
  desk,
  scrollerRef,
  waitingHere,
  isAskInDock,
  isPinned,
  isStepsOnly,
  isBehind,
  onSuspendAnchor,
  onJump,
}: Props) => {
  const offscreen = useDecisionOffscreen({ desk, scrollerRef });
  const list = useContext(DecisionListContext);
  const question = waitingHere[0];
  const isQuestionShown = !isAskInDock && !isPinned && !isStepsOnly && question !== undefined;
  const isHookShown = offscreen !== null && !isStepsOnly;
  return (
    <>
      {isQuestionShown ? (
        <QuestionWaitingPill count={waitingHere.length} questionId={question.id} />
      ) : null}
      {isHookShown ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10">
          <ConversationColumn>
            <DecisionHook
              decision={offscreen}
              moreCount={Math.max(0, (list?.count ?? 1) - 1)}
              onSuspendAnchor={onSuspendAnchor}
            />
          </ConversationColumn>
        </div>
      ) : null}
      <JumpToLatest
        isVisible={isBehind && !isHookShown && (isAskInDock || waitingHere.length === 0)}
        onJump={() => {
          onSuspendAnchor();
          onJump();
        }}
      />
    </>
  );
};
