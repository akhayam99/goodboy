import { useCallback, useContext, useEffect, useRef } from 'react';
import { appScrollIntoView } from '@goodboy/ui';
import type { Agent, OpenQuestion, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { formatAge } from '../../../../shared/utils/time/formatAge';
import { useAskerLine } from '../../../../store/hooks/useAskerLine';
import { DecisionListContext } from '../../../decisions/decisionListContext';
import { useAnswerQuestion } from '../../hooks/useAnswerQuestion';
import { useOfferAnswerUndo } from '../../hooks/useOfferAnswerUndo';
import {
  canSendQuestionAsMessage,
  useSendQuestionAsMessage,
} from '../../hooks/useSendQuestionAsMessage';
import { useQuestionDelegateControls } from '../../hooks/useQuestionDelegateControls';
import { QuestionCard, type QuestionCardState } from './QuestionCard';
import type { QuestionPagerModel } from './QuestionCard/QuestionPager';
import { useOpenQuestions } from './useOpenQuestions';
import { useObjectMenuTrigger } from '../../../actions/useObjectMenuTrigger';
import { useNow } from '../../../../shared/hooks/useNow';

type Props = {
  readonly question: OpenQuestion;
  readonly sessionId: SessionId;
  readonly variant: 'full' | 'compact';
  readonly isDocked?: boolean;
  readonly look?: 'page' | 'row';
  readonly isFramed?: boolean;
  readonly note?: string | null;
  readonly pager?: QuestionPagerModel | null;
  readonly autoFocus?: boolean;
  readonly onAnswered?: (question: OpenQuestion) => void;
  readonly onSkip?: (() => void) | null;
  readonly onDismiss?: (() => void) | null;
};

const NO_AGENTS: ReadonlyArray<Agent> = [];

export const LiveQuestionCard = ({
  question,
  sessionId,
  variant,
  isDocked = false,
  look = 'page',
  isFramed = true,
  note = null,
  pager = null,
  autoFocus = false,
  onAnswered,
  onSkip = null,
  onDismiss = null,
}: Props) => {
  const now = useNow(30_000);
  const rootRef = useRef<HTMLDivElement>(null);
  const clearQuestionFocus = useAppStore((state) => state.clearQuestionFocus);
  const isFocusTarget = useAppStore((state) => state.questionFocusTarget === question.id);
  const agents = useAppStore((state) => state.sessionPhaseRuns?.[sessionId] ?? NO_AGENTS);
  const draft = useOpenQuestions((state) => state.drafts[question.id]);
  const isStaged = useOpenQuestions((state) => state.staged.includes(question.id));
  const toggleSuggestion = useOpenQuestions((state) => state.toggleSuggestion);
  const toggleCustomField = useOpenQuestions((state) => state.toggleCustomField);
  const setCustomAnswer = useOpenQuestions((state) => state.setCustomAnswer);
  const delegate = useQuestionDelegateControls({ sessionId, question });
  const offerAnswerUndo = useOfferAnswerUndo({ sessionId });
  const { answer, undo } = useAnswerQuestion({ sessionId, onPersisted: offerAnswerUndo });
  const sendAsMessage = useSendQuestionAsMessage({ sessionId });
  const menu = useObjectMenuTrigger({
    target: {
      kind: 'question',
      sessionId,
      questionId: question.id,
      askerId: question.createdByAgentId ?? null,
    },
    anchorKey: `question-card:${question.id}`,
  });

  const askerLine = useAskerLine({ sessionId, agentId: question.createdByAgentId ?? null });
  const list = useContext(DecisionListContext);
  const clearDraft = useOpenQuestions((state) => state.clearDraft);

  const asker =
    question.createdByAgentId == null
      ? null
      : (agents.find((agent) => agent.id === question.createdByAgentId) ?? null);
  const answeredBy =
    question.answeredByAgentId == null
      ? null
      : (agents.find((agent) => agent.id === question.answeredByAgentId)?.name ?? null);
  const mode = question.selectMode ?? 'one';
  const state: QuestionCardState = isStaged ? 'staged' : 'open';
  const recommended = question.recommendedAnswer?.trim() ?? '';
  const shouldPickRecommended =
    variant === 'full' &&
    state === 'open' &&
    mode === 'one' &&
    recommended !== '' &&
    draft === undefined;

  useEffect(() => {
    if (shouldPickRecommended) {
      toggleSuggestion(question.id, recommended, mode);
    }
  }, [mode, question.id, recommended, shouldPickRecommended, toggleSuggestion]);
  useEffect(() => {
    if (!isFocusTarget) {
      return;
    }
    list?.choose({ id: `question:${question.id}` });
    const root = rootRef.current;
    appScrollIntoView({ element: root, behavior: 'smooth', block: 'center' });
    root
      ?.querySelector<HTMLElement>('[data-question-card], [data-decision]')
      ?.focus({ preventScroll: true });
    clearQuestionFocus();
  }, [clearQuestionFocus, isFocusTarget, list, question.id]);
  const age = formatAge({ from: question.createdAt, now });

  const handleAnswer = useCallback(() => {
    void answer(question);
    onAnswered?.(question);
  }, [answer, onAnswered, question]);

  const handleSendAsMessage = useCallback(() => {
    void sendAsMessage(question).then((isSent) => {
      if (isSent) {
        onAnswered?.(question);
      }
    });
  }, [onAnswered, question, sendAsMessage]);

  return (
    <div
      ref={rootRef}
      data-oq-anchor={question.id}
      onContextMenu={menu.onContextMenu}
      onKeyDown={menu.onKeyDown}
      className="min-w-0"
    >
      <QuestionCard
        question={question}
        variant={variant}
        isDocked={isDocked}
        look={look}
        askerLine={note ?? askerLine}
        onClear={() => clearDraft(question.id)}
        isFramed={isFramed}
        state={state}
        askerName={asker?.name ?? null}
        age={age}
        draft={draft}
        pager={pager}
        delegate={delegate}
        answeredByName={answeredBy}
        autoFocus={autoFocus}
        onToggleSuggestion={(suggestion) => toggleSuggestion(question.id, suggestion, mode)}
        onToggleCustomField={() => toggleCustomField(question.id, mode)}
        onSetCustomAnswer={(text) => setCustomAnswer(question.id, text)}
        onAnswer={handleAnswer}
        onSkip={onSkip}
        onSendAsMessage={canSendQuestionAsMessage(question) ? handleSendAsMessage : null}
        onUndo={state === 'staged' ? () => undo(question.id) : null}
        onDismiss={onDismiss}
      />
    </div>
  );
};
