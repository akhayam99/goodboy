import { useEffect, useId, useRef, type KeyboardEvent } from 'react';
import { cn } from '@goodboy/ui';
import type { OpenQuestion } from '@goodboy/types';

import type { QuestionDelegateControls } from '../../../hooks/useQuestionDelegateControls';
import { AnswerSubmitButton } from '../AnswerSubmitButton';
import { DelegateAnswerRow } from '../DelegateAnswerRow';
import { DelegateWaitingRow } from '../DelegateWaitingRow';
import { deriveSuggestions } from '../deriveSuggestions';
import { orderSuggestions } from '../../../orderSuggestions';
import { questionParts } from '../questionParts';
import { isDraftReady, type QuestionDraft } from '../useOpenQuestions';
import { QuestionAnswerDone } from './QuestionAnswerDone';
import { QuestionAnswerInput } from './QuestionAnswerInput';
import type { AgentKind } from '../../../../session/agent-kind';
import { QuestionCardHead } from './QuestionCardHead';
import { inputModeOf } from './inputModeOf';
import type { QuestionPagerModel } from './QuestionPager';
import { questionDoneLabel } from './questionDoneLabel';
import { questionMenuOf } from './questionMenuOf';
import { RESOLVED_BY_AGENT } from './resolvedByAgent';

export type QuestionCardState = 'open' | 'staged' | 'answered' | 'dismissed';

type Props = {
  readonly question: OpenQuestion;
  readonly variant: 'full' | 'compact';
  readonly isDocked?: boolean;
  readonly isFramed?: boolean;
  readonly state: QuestionCardState;
  readonly askerName: string | null;
  readonly askerKind?: AgentKind | null;
  readonly age: string;
  readonly draft: QuestionDraft | undefined;
  readonly pager: QuestionPagerModel | null;
  readonly delegate: QuestionDelegateControls;
  readonly answeredByName?: string | null;
  readonly autoFocus?: boolean;
  readonly onToggleSuggestion: (suggestion: string) => void;
  readonly onToggleCustomField: () => void;
  readonly onSetCustomAnswer: (text: string) => void;
  readonly onAnswer: () => void;
  readonly onSkip: (() => void) | null;
  readonly onSendAsMessage?: (() => void) | null;
  readonly onUndo: (() => void) | null;
  readonly onDismiss: (() => void) | null;
};

const BLOCKING_DESCRIPTION = 'This answer is required before the agent can go on.';

export const QuestionCard = ({
  question,
  variant,
  isDocked = false,
  isFramed = true,
  state,
  askerName,
  askerKind = null,
  age,
  draft,
  pager,
  delegate,
  answeredByName = null,
  autoFocus = false,
  onToggleSuggestion,
  onToggleCustomField,
  onSetCustomAnswer,
  onAnswer,
  onSkip,
  onSendAsMessage = null,
  onUndo,
  onDismiss,
}: Props) => {
  const articleRef = useRef<HTMLElement>(null);
  const blockingId = useId();
  const isCompact = variant === 'compact';

  useEffect(() => {
    if (!autoFocus) {
      return;
    }
    articleRef.current?.focus({ preventScroll: true });
  }, [autoFocus, question.id]);

  const parts = questionParts({ text: question.text });
  const recommended = question.recommendedAnswer?.trim() ?? '';
  const suggestions = orderSuggestions({
    suggestions:
      question.suggestedAnswers.length > 0
        ? question.suggestedAnswers
        : deriveSuggestions(question.text),
    recommendedAnswer: recommended,
  });
  const inputMode = inputModeOf({ question, suggestions });
  const isOpen = state === 'open';
  const isWaiting = delegate.delegateState === 'running';
  const isHandedOff = delegate.delegateState === 'chosen';
  const canAnswer = isOpen && !isWaiting && (isHandedOff || isDraftReady(draft));
  const isLive = state === 'open' || state === 'staged';
  const isBlockingNow = question.isBlocking && isOpen;
  const answerText = question.userAnswer ?? '';
  const showsAnswerLine =
    state === 'answered' && answerText.length > 0 && answerText !== RESOLVED_BY_AGENT;

  const dismiss = isOpen && !question.isBlocking && !isWaiting ? onDismiss : null;
  const menuEntries =
    isCompact || !isOpen || isWaiting
      ? []
      : questionMenuOf({
          delegateState: delegate.delegateState,
          onChooseDelegate: delegate.onChooseDelegate,
          onSendAsMessage: isHandedOff ? null : onSendAsMessage,
          isSendReady: canAnswer,
          onDismiss: dismiss,
        });
  const hasMenu = menuEntries.length > 1;
  const isDelegateInFooter = isCompact && !isHandedOff;
  const isDelegateOnlyInMenu =
    !hasMenu && menuEntries.some((entry) => entry.kind === 'item' && entry.key === 'delegate');
  const isDelegateRowShown = isCompact || isHandedOff || isDelegateOnlyInMenu;
  const delegateRow = (
    <DelegateAnswerRow
      state={delegate.delegateState}
      hints={delegate.delegateHints}
      routing={delegate.delegateRouting}
      connectedProviders={delegate.connectedProviders}
      onChoose={delegate.onChooseDelegate}
      onCancel={delegate.onCancelDelegate}
      onHints={delegate.onDelegateHints}
      onRouting={delegate.onDelegateRouting}
    />
  );

  const focusCard = () => articleRef.current?.focus({ preventScroll: true });

  const submit = () => {
    if (!canAnswer) {
      return;
    }
    onAnswer();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (!isOpen || isWaiting || event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    const target = event.target;
    if (target instanceof HTMLTextAreaElement || target instanceof HTMLInputElement) {
      return;
    }
    if (/^[1-9]$/.test(event.key) && inputMode !== 'text' && !isHandedOff) {
      const index = Number(event.key) - 1;
      if (index < suggestions.length) {
        event.preventDefault();
        onToggleSuggestion(suggestions[index]!);
        return;
      }
      if (index === suggestions.length) {
        event.preventDefault();
        onToggleCustomField();
      }
      return;
    }
    if (event.key !== 'Enter') {
      return;
    }
    const role = target instanceof HTMLElement ? target.getAttribute('role') : null;
    const isOptionButton = role === 'radio' || role === 'checkbox';
    if (target instanceof HTMLButtonElement && !isOptionButton) {
      return;
    }
    event.preventDefault();
    if (event.repeat) {
      return;
    }
    submit();
  };

  return (
    <article
      ref={articleRef}
      tabIndex={-1}
      data-question-card={question.id}
      data-state={state}
      aria-label={parts.title}
      aria-describedby={isBlockingNow ? blockingId : undefined}
      onKeyDown={handleKeyDown}
      style={{ outline: 'none' }}
      className={cn(
        '@container flex min-w-0 flex-col outline-none motion-safe:animate-fade-in',
        isCompact && !isDocked && isFramed && 'rounded-lg bg-subtle p-default',
        isCompact ? 'gap-2' : 'gap-4',
      )}
    >
      <QuestionCardHead
        parts={parts}
        isCompact={isCompact}
        isDocked={isDocked}
        isBlocking={isBlockingNow}
        askerKind={askerKind}
        age={age}
        pager={pager}
        menu={hasMenu ? menuEntries : null}
        onDismiss={hasMenu ? null : dismiss}
      />
      {isLive && isWaiting && (
        <DelegateWaitingRow
          onOpen={delegate.onOpenDelegate}
          onTakeBack={delegate.onTakeBackDelegate}
        />
      )}
      {isLive && !isWaiting && (
        <QuestionAnswerInput
          questionId={question.id}
          inputMode={inputMode}
          suggestions={suggestions}
          recommended={recommended}
          selectedSuggestions={draft?.selectedSuggestions ?? []}
          customAnswer={draft?.customAnswer ?? ''}
          showCustomField={draft?.showCustomField ?? false}
          askerName={askerName}
          isSettled={state === 'staged'}
          isHandedOff={isHandedOff}
          isCompact={isCompact}
          onToggleSuggestion={onToggleSuggestion}
          onToggleCustomField={onToggleCustomField}
          onSetCustomAnswer={onSetCustomAnswer}
          onSubmit={submit}
          onEscape={focusCard}
        />
      )}
      {isOpen && !isWaiting && (
        <>
          {isDelegateInFooter || !isDelegateRowShown ? null : delegateRow}
          <AnswerSubmitButton
            lead={isDelegateInFooter ? delegateRow : undefined}
            inputMode={inputMode}
            optionCount={suggestions.length}
            canAnswer={canAnswer}
            isHandOff={isHandedOff}
            onAnswer={submit}
            onSkip={onSkip}
            onSendAsMessage={hasMenu ? null : onSendAsMessage}
          />
        </>
      )}
      {!isOpen && (
        <QuestionAnswerDone
          label={questionDoneLabel({ state, question, askerName, answeredByName, isHandedOff })}
          answer={showsAnswerLine ? answerText : null}
          onUndo={onUndo}
        />
      )}
      {isBlockingNow && (
        <span id={blockingId} className="sr-only">
          {BLOCKING_DESCRIPTION}
        </span>
      )}
    </article>
  );
};
