import type { ReactNode } from 'react';
import type { OpenQuestion } from '@goodboy/types';
import { Markdown } from '@goodboy/ui';
import { DecisionAsk, DecisionLine } from '../../../../decisions/decisionSurfaces';
import type { QuestionDelegateControls } from '../../../hooks/useQuestionDelegateControls';
import { QUESTION_DELEGATE_COPY } from '../../../questionDelegate';
import { SEND_AS_MESSAGE_HINT } from '../AnswerSubmitButton';
import type { AnswerInputMode } from '../AnswerSubmitButton/answerInputMode';
import { DelegateAnswerRow } from '../DelegateAnswerRow';
import { DelegateWaitingRow } from '../DelegateWaitingRow';
import type { QuestionParts } from '../../../questionParts';
import { deriveDraftAnswer, type QuestionDraft } from '../useOpenQuestions';

type Props = {
  readonly question: OpenQuestion;
  readonly parts: QuestionParts;
  readonly asker: string;
  readonly look: 'page' | 'row';
  readonly isFramed: boolean;
  readonly inputMode: AnswerInputMode;
  readonly suggestions: ReadonlyArray<string>;
  readonly recommended: string;
  readonly draft: QuestionDraft | undefined;
  readonly delegate: QuestionDelegateControls;
  readonly isStaged: boolean;
  readonly canAnswer: boolean;
  readonly input: ReactNode;
  readonly onToggleSuggestion: (suggestion: string) => void;
  readonly onToggleCustomField: () => void;
  readonly onClear: () => void;
  readonly onAnswer: () => void;
  readonly onSendAsMessage: (() => void) | null;
  readonly onUndo: (() => void) | null;
  readonly onDismiss: (() => void) | null;
};

type MarkParams = {
  readonly index: number;
};

type PickParams = {
  readonly value: string | null;
};

const OTHER = 'something-else';
const SHORT = 'A question waits for you';

export const QuestionAsk = ({
  question,
  parts,
  asker,
  look,
  isFramed,
  inputMode,
  suggestions,
  recommended,
  draft,
  delegate,
  isStaged,
  canAnswer,
  input,
  onToggleSuggestion,
  onToggleCustomField,
  onClear,
  onAnswer,
  onSendAsMessage,
  onUndo,
  onDismiss,
}: Props) => {
  const id = `question:${question.id}`;
  const isWaiting = delegate.delegateState === 'running';
  const isHandedOff = delegate.delegateState === 'chosen';
  if (isStaged) {
    return (
      <DecisionLine
        id={id}
        kind="done"
        look={look}
        text={parts.title}
        answer={isHandedOff ? QUESTION_DELEGATE_COPY.recap : deriveDraftAnswer(draft)}
        note="sends with the rest"
        {...(onUndo !== null && { onUndo })}
      />
    );
  }
  const isRows = inputMode === 'one' && !isHandedOff && !isWaiting;
  const isCustomOpen = draft?.showCustomField === true;
  const picked = isCustomOpen ? OTHER : (draft?.selectedSuggestions[0] ?? null);
  const delegateState = delegate.delegateState;
  const mark = ({ index }: MarkParams): void => {
    const suggestion = suggestions[index];
    if (suggestion !== undefined) {
      onToggleSuggestion(suggestion);
      return;
    }
    onToggleCustomField();
  };
  return (
    <DecisionAsk
      id={id}
      asker={asker}
      question={parts.title}
      short={SHORT}
      look={look}
      isFramed={isFramed}
      detail={
        parts.context === '' ? null : <Markdown text={parts.context} className="break-words" />
      }
      {...(isRows
        ? {
            choices: [
              ...suggestions.map((suggestion) => ({
                value: suggestion,
                label: suggestion,
                isRecommended: recommended !== '' && suggestion === recommended,
              })),
              { value: OTHER, label: 'Something else' },
            ],
            picked,
            onPick: ({ value }: PickParams) => {
              if (value === null) {
                onClear();
                return;
              }
              mark({ index: value === OTHER ? suggestions.length : suggestions.indexOf(value) });
            },
          }
        : inputMode === 'many' && !isHandedOff && !isWaiting
          ? { keys: { count: suggestions.length + 1, onMark: mark } }
          : {})}
      main={
        isWaiting
          ? null
          : {
              label: isHandedOff ? 'Send to agent' : 'Answer',
              anchor: 'question-answer',
              isBusy: false,
              isDisabled: !canAnswer,
            }
      }
      quiet={[
        ...(delegateState === 'available' ||
        delegateState === 'retry' ||
        delegateState === 'blocked'
          ? [
              {
                label: QUESTION_DELEGATE_COPY.offer,
                isDisabled: delegateState === 'blocked',
                ...(delegateState === 'retry' && { hint: QUESTION_DELEGATE_COPY.retry }),
                ...(delegateState === 'blocked' && { hint: QUESTION_DELEGATE_COPY.blocked }),
                onSelect: delegate.onChooseDelegate,
              },
            ]
          : []),
        ...(onSendAsMessage === null || isHandedOff || isWaiting || !canAnswer
          ? []
          : [{ label: 'Send as message', hint: SEND_AS_MESSAGE_HINT, onSelect: onSendAsMessage }]),
        ...(onDismiss === null ? [] : [{ label: 'Dismiss question', onSelect: onDismiss }]),
      ]}
      isKeyAllowed
      hasOwnFold
      status={delegateState === 'retry' ? QUESTION_DELEGATE_COPY.retry : null}
      foot={isRows && isCustomOpen ? input : null}
      onAnswer={onAnswer}
    >
      {isWaiting ? (
        <DelegateWaitingRow
          onOpen={delegate.onOpenDelegate}
          onTakeBack={delegate.onTakeBackDelegate}
        />
      ) : null}
      {isHandedOff ? (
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
      ) : null}
      {isRows || isWaiting || isHandedOff ? null : input}
    </DecisionAsk>
  );
};
