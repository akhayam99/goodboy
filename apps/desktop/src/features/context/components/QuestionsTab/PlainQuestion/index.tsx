import { useCallback, useState } from 'react';
import { Button, cn, ICON_SIZE, KeyHint, Markdown } from '@goodboy/ui';
import { CircleAlert } from '@goodboy/ui/icons';
import type { OpenQuestion, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { formatCombo } from '../../../../../shared/keyboard/formatCombo';
import { useDeskDecision } from '../../../../decisions/decisionSurfaces';
import { useSendQuestionAsMessage } from '../../../hooks/useSendQuestionAsMessage';
import { useQuestionDelegateControls } from '../../../hooks/useQuestionDelegateControls';
import { plainText } from '../../../../../shared/utils/plainText';
import { answersShownOf } from '../../../answersShownOf';
import { questionParts } from '../../../questionParts';
import { DelegateWaitingRow } from '../DelegateWaitingRow';
import { inputModeOf } from '../../../inputModeOf';
import { isDraftReady, messageTextOf, PERSON_ANSWERS, useOpenQuestions } from '../useOpenQuestions';
import { useLastWords } from '../../../../../shared/hooks/useLastWords';
import { HandOff } from './HandOff';
import { OwnAnswer } from './OwnAnswer';
import { QuestionAnswers } from './QuestionAnswers';
import { QuestionOffers } from './QuestionOffers';

type Props = {
  readonly question: OpenQuestion;
  readonly sessionId: SessionId;
  readonly isGone: boolean;
  readonly headingLevel: 2 | 3 | null;
  readonly onDismiss: (() => void) | null;
  readonly onSent: () => void;
  readonly onLeave: () => void;
};

type AnswerParams = {
  readonly answer: string;
};

const HEADING_LETTERS = 140;

const HEADING_TAG = { 2: 'h2', 3: 'h3' } as const;

export const PlainQuestion = ({
  question,
  sessionId,
  isGone,
  headingLevel,
  onDismiss,
  onSent,
  onLeave,
}: Props) => {
  const Heading = headingLevel === null ? 'p' : HEADING_TAG[headingLevel];
  const draft = useOpenQuestions((state) => state.drafts[question.id]);
  const toggleSuggestion = useOpenQuestions((state) => state.toggleSuggestion);
  const toggleCustomField = useOpenQuestions((state) => state.toggleCustomField);
  const setCustomAnswer = useOpenQuestions((state) => state.setCustomAnswer);
  const setAnswerIntent = useOpenQuestions((state) => state.setAnswerIntent);
  const holdAnswer = useAppStore((state) => state.holdAnswer);
  const failure = useAppStore((state) => state.failedAnswers[question.id] ?? null);
  const sendAsMessage = useSendQuestionAsMessage({ sessionId });
  const delegate = useQuestionDelegateControls({ sessionId, question });
  const { title: written, context } = questionParts({ text: question.text });
  const title = plainText({ text: written });
  const recommended = question.recommendedAnswer?.trim() ?? '';
  const answers = answersShownOf({ question });
  const mode = inputModeOf({ question, suggestions: answers });
  const isDelegated = delegate.delegateState === 'running';
  const isHandedOff = !isGone && delegate.delegateState === 'chosen';
  const isInert = isGone || isDelegated || isHandedOff;
  const own = draft?.customAnswer ?? '';
  const selected = draft?.selectedSuggestions ?? [];
  const isPickKept = mode === 'one' && draft?.showCustomField !== true;
  const earlier = isPickKept ? (selected[0] ?? null) : null;
  const canSendMany = mode === 'many' && isDraftReady(draft);

  const send = useCallback((): void => {
    setAnswerIntent(question.id, PERSON_ANSWERS);
    if (holdAnswer({ sessionId, question })) {
      onSent();
    }
  }, [holdAnswer, onSent, question, sessionId, setAnswerIntent]);
  const pick = ({ answer: picked }: AnswerParams): void => {
    toggleSuggestion(question.id, picked, mode === 'many' ? 'many' : 'one');
    if (mode !== 'many') {
      send();
    }
  };
  const sendOwn = (): void => {
    if (own.trim() === '') {
      return;
    }
    if (mode !== 'many') {
      toggleCustomField(question.id, 'one');
    }
    send();
  };
  const [isSendingMessage, setIsSendingMessage] = useState(false);
  const sendMessage = async (): Promise<void> => {
    if (mode !== 'many' && own.trim() !== '') {
      toggleCustomField(question.id, 'one');
    }
    setIsSendingMessage(true);
    await sendAsMessage(question);
    setIsSendingMessage(false);
  };
  const lastWords = useLastWords<'own' | 'answer' | 'message'>({
    text: own,
    targetKey: question.id,
    onSend: ({ mode: part }) => {
      if (part === 'own') {
        sendOwn();
        return;
      }
      if (part === 'message') {
        void sendMessage();
        return;
      }
      if (canSendMany) {
        send();
      }
    },
  });
  const answer = (): void => lastWords.submit({ mode: 'answer' });
  const { cardRef } = useDeskDecision({
    id: `question:${question.id}`,
    short: 'A question waits for you',
    isOpen: !isInert,
    hasMark: false,
    decision: {
      isHeardFromField: false,
      choiceCount: isInert ? 0 : answers.length,
      isKeyAllowed: mode === 'many',
      canAnswer: canSendMany,
      mark: ({ index }) => {
        const picked = answers[index];
        if (picked !== undefined) {
          pick({ answer: picked });
        }
      },
      clear: () => undefined,
      answer,
    },
  });

  return (
    <article
      ref={cardRef}
      data-plain-question={question.id}
      aria-label={title}
      className="flex min-w-0 flex-col gap-default"
    >
      <div dir="auto" className="flex min-w-0 flex-col gap-tight">
        <Heading
          className={cn(
            'min-w-0 wrap-anywhere',
            title.length > HEADING_LETTERS ? 'text-prose' : 'text-title',
            isGone ? 'text-muted-foreground' : 'text-foreground',
          )}
        >
          {title}
        </Heading>
        {context === '' ? null : <Markdown text={context} className="break-words" />}
      </div>
      {failure === null || isGone ? null : (
        <p role="alert" className="flex min-w-0 items-start gap-tight text-ui text-foreground">
          <CircleAlert size={ICON_SIZE.notice} aria-hidden className="shrink-0 text-danger" />
          <span className="min-w-0 wrap-anywhere">{`Your answer didn't go out: ${failure}`}</span>
        </p>
      )}
      {isDelegated && !isGone ? (
        <DelegateWaitingRow
          onOpen={delegate.onOpenDelegate}
          onTakeBack={delegate.onTakeBackDelegate}
        />
      ) : null}
      {isHandedOff ? (
        <HandOff sessionId={sessionId} question={question} delegate={delegate} />
      ) : null}
      {isInert || answers.length === 0 ? null : (
        <QuestionAnswers
          answers={answers}
          recommended={recommended}
          picked={mode === 'many' ? selected : null}
          hasOwnText={own.trim() !== ''}
          onPick={pick}
          onAnswer={answer}
        />
      )}
      {isInert || failure !== null || earlier === null ? null : (
        <p data-earlier-pick="" className="min-w-0 text-meta wrap-anywhere text-muted-foreground">
          {`You picked "${earlier}" before. It hasn't been sent.`}
        </p>
      )}
      {isInert ? null : (
        <OwnAnswer
          questionId={question.id}
          text={own}
          isOnly={answers.length === 0}
          isDisabled={false}
          isSendShown={mode !== 'many'}
          onChange={(text) => setCustomAnswer(question.id, text)}
          lastWords={lastWords}
          onSend={() => lastWords.submit({ mode: 'own' })}
          onLeave={onLeave}
        />
      )}
      {isInert || (mode !== 'many' && onDismiss === null) ? null : (
        <div className="flex min-w-0 flex-wrap items-center gap-default">
          {mode === 'many' ? (
            <Button size="md" disabled={!canSendMany} onClick={answer}>
              Answer
              <KeyHint keys={formatCombo({ combo: 'Enter' })} isOnTone={canSendMany} />
            </Button>
          ) : null}
          {onDismiss === null ? null : (
            <QuestionOffers
              question={question}
              delegate={delegate}
              hasAnswer={messageTextOf({ draft }) !== ''}
              isSending={isSendingMessage}
              onSendAsMessage={() => lastWords.submit({ mode: 'message' })}
              onDismiss={onDismiss}
            />
          )}
        </div>
      )}
    </article>
  );
};
