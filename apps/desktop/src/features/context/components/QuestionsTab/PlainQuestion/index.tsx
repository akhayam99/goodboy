import { useCallback, type MouseEvent } from 'react';
import { Button, cn, ICON_SIZE, Markdown } from '@goodboy/ui';
import { CircleAlert } from '@goodboy/ui/icons';
import type { OpenQuestion, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { AnswerOptionRow } from '../../../../../shared/components/AnswerOptionRow';
import { useDeskDecision } from '../../../../decisions/decisionSurfaces';
import { useQuestionDelegateControls } from '../../../hooks/useQuestionDelegateControls';
import { questionParts } from '../../../questionParts';
import { DelegateWaitingRow } from '../DelegateWaitingRow';
import { inputModeOf } from '../QuestionCard/inputModeOf';
import { suggestionsOf } from '../QuestionCard/suggestionsOf';
import { isDraftReady, PERSON_ANSWERS, useOpenQuestions } from '../useOpenQuestions';
import { AnswerRow } from './AnswerRow';
import { areShortAnswers } from './areShortAnswers';
import { OwnAnswer } from './OwnAnswer';

type Props = {
  readonly question: OpenQuestion;
  readonly sessionId: SessionId;
  readonly isGone: boolean;
  readonly onSent: () => void;
  readonly onLeave: () => void;
};

type AnswerParams = {
  readonly answer: string;
};

type PressParams = AnswerParams & {
  readonly event: MouseEvent<HTMLElement>;
};

const HEADING_LETTERS = 140;

export const PlainQuestion = ({ question, sessionId, isGone, onSent, onLeave }: Props) => {
  const draft = useOpenQuestions((state) => state.drafts[question.id]);
  const toggleSuggestion = useOpenQuestions((state) => state.toggleSuggestion);
  const toggleCustomField = useOpenQuestions((state) => state.toggleCustomField);
  const setCustomAnswer = useOpenQuestions((state) => state.setCustomAnswer);
  const setAnswerIntent = useOpenQuestions((state) => state.setAnswerIntent);
  const holdAnswer = useAppStore((state) => state.holdAnswer);
  const failure = useAppStore((state) => state.failedAnswers[question.id] ?? null);
  const delegate = useQuestionDelegateControls({ sessionId, question });
  const { title, context } = questionParts({ text: question.text });
  const recommended = question.recommendedAnswer?.trim() ?? '';
  const answers = suggestionsOf({ question, recommended });
  const mode = inputModeOf({ question, suggestions: answers });
  const isDelegated = delegate.delegateState === 'running';
  const isInert = isGone || isDelegated;
  const own = draft?.customAnswer ?? '';
  const selected = draft?.selectedSuggestions ?? [];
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
  const press = ({ event, answer: picked }: PressParams): void => {
    if (event.detail <= 1) {
      pick({ answer: picked });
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
  const { cardRef } = useDeskDecision({
    id: `question:${question.id}`,
    short: 'A question waits for you',
    isOpen: !isInert,
    hasMark: false,
    decision: {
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
      answer: send,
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
        <h2
          className={cn(
            'min-w-0 wrap-anywhere',
            title.length > HEADING_LETTERS ? 'text-prose' : 'text-title',
            isGone ? 'text-muted-foreground' : 'text-foreground',
          )}
        >
          {title}
        </h2>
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
      {isInert || answers.length === 0 ? null : mode === 'many' ? (
        <div role="group" aria-label="Pick one or more answers" className="flex flex-col">
          {answers.map((entry, index) => (
            <AnswerOptionRow
              key={entry}
              label={entry}
              keyHint={index + 1}
              mode="many"
              selected={selected.includes(entry)}
              recommended={entry === recommended}
              onToggle={() => pick({ answer: entry })}
            />
          ))}
        </div>
      ) : areShortAnswers({ answers }) ? (
        <div role="group" aria-label="Answers" className="flex min-w-0 flex-wrap gap-tight">
          {answers.map((entry) => (
            <Button
              key={entry}
              dir="auto"
              size="md"
              variant={entry === recommended && own.trim() === '' ? 'primary' : 'secondary'}
              className="h-auto min-h-8 max-w-full py-1 wrap-anywhere whitespace-normal"
              {...(entry === recommended && { title: 'Recommended' })}
              onClick={(event) => press({ event, answer: entry })}
            >
              {entry}
            </Button>
          ))}
        </div>
      ) : (
        <div
          role="group"
          aria-label="Answers"
          className="relative -left-3 flex w-[calc(100%+24px)] flex-col gap-0.5"
        >
          {answers.map((entry, index) => (
            <AnswerRow
              key={entry}
              answer={entry}
              number={index + 1}
              isRecommended={entry === recommended}
              isDisabled={false}
              onSend={(event) => press({ event, answer: entry })}
            />
          ))}
        </div>
      )}
      {isInert ? null : (
        <OwnAnswer
          questionId={question.id}
          text={own}
          isOnly={answers.length === 0}
          isDisabled={false}
          isSendShown={mode !== 'many'}
          onChange={(text) => setCustomAnswer(question.id, text)}
          onSend={sendOwn}
          onLeave={onLeave}
        />
      )}
      {mode === 'many' && !isInert ? (
        <span className="flex">
          <Button size="md" disabled={!canSendMany} onClick={send}>
            Answer
          </Button>
        </span>
      ) : null}
    </article>
  );
};
