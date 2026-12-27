import { useContext, useEffect, useRef, type KeyboardEvent } from 'react';
import { appScrollIntoView, cn, PRESS_AGAIN, StatusMark, TruncatedText } from '@goodboy/ui';
import type { OpenQuestion, SessionId } from '@goodboy/types';
import { hearsKeys } from '../../../../../shared/keyboard/hearsKeys';
import { useAppStore } from '../../../../../store';
import { PlainQuestion, useQuestionMenu } from '../../../../context/questionCardSurfaces';
import { DecisionDeskContext } from '../../../../decisions/decisionDeskContext';
import { attentionMarkOf } from '../../../attentionMarkOf';
import { usePressGuard } from '../../../hooks/usePressGuard';
import { focusAnswer } from './focusAnswer';

type Props = {
  readonly sessionId: SessionId;
  readonly question: OpenQuestion;
  readonly note: string;
  readonly isGone: boolean;
  readonly headingLevel: 3 | null;
  readonly onOpen: () => void;
  readonly onSent: () => void;
  readonly onDismiss: () => void;
};

type KeyParams = {
  readonly event: KeyboardEvent<HTMLElement>;
};

const WRITING = 'textarea, input, select, [contenteditable="true"], [role="menu"]';

export const QuestionTurn = ({
  sessionId,
  question,
  note,
  isGone,
  headingLevel,
  onOpen,
  onSent,
  onDismiss,
}: Props) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const desk = useContext(DecisionDeskContext);
  const isFocusTarget = useAppStore((state) => state.questionFocusTarget === question.id);
  const clearQuestionFocus = useAppStore((state) => state.clearQuestionFocus);
  const guard = usePressGuard({ shownKey: question.id, rootRef });
  const menu = useQuestionMenu({ sessionId, question });
  const openRef = useRef(onOpen);
  openRef.current = onOpen;
  useEffect(() => {
    if (!isFocusTarget) {
      return;
    }
    openRef.current();
    appScrollIntoView({ element: rootRef.current, behavior: 'smooth', block: 'center' });
    focusAnswer({ root: rootRef.current });
    clearQuestionFocus();
  }, [clearQuestionFocus, isFocusTarget]);
  const pressKey = ({ event }: KeyParams): void => {
    menu.onKeyDown(event);
    if (event.defaultPrevented || event.repeat || !(event.target instanceof Element)) {
      return;
    }
    if (!hearsKeys({ state: useAppStore.getState(), element: event.currentTarget })) {
      return;
    }
    const isOnButton = event.key === 'Enter' && event.target.closest('button, a') !== null;
    if (isOnButton || event.target.closest(WRITING) !== null) {
      return;
    }
    const hasModifier = event.metaKey || event.ctrlKey || event.altKey;
    const id = `question:${question.id}`;
    if (desk?.press({ id, key: event.key, hasModifier }) === true) {
      event.preventDefault();
    }
  };
  return (
    <div
      ref={rootRef}
      data-oq-anchor={question.id}
      data-question-turn=""
      data-armed={guard.isArmed ? '' : undefined}
      role="group"
      aria-label={note}
      tabIndex={-1}
      onContextMenu={menu.onContextMenu}
      onPointerDownCapture={(event) => guard.noteDown({ event })}
      onKeyDownCapture={(event) => guard.noteKey({ event })}
      onClickCapture={(event) => guard.isEarly({ event })}
      onKeyDown={(event) => pressKey({ event })}
      className={cn('flex min-w-0 flex-col gap-tight outline-none', PRESS_AGAIN)}
    >
      <div className="flex h-8 min-w-0 items-center gap-tight">
        <StatusMark mark={attentionMarkOf({ reason: 'open-question' })} />
        <TruncatedText className="min-w-0 text-ui text-muted-foreground">{note}</TruncatedText>
      </div>
      <PlainQuestion
        sessionId={sessionId}
        question={question}
        isGone={isGone}
        headingLevel={headingLevel}
        onDismiss={onDismiss}
        onSent={onSent}
        onLeave={() => rootRef.current?.focus({ preventScroll: true })}
      />
    </div>
  );
};
