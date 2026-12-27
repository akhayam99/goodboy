import type { KeyboardEvent, MouseEvent } from 'react';
import { Button } from '@goodboy/ui';
import { hearsKeys } from '../../../../../shared/keyboard/hearsKeys';
import { useAppStore } from '../../../../../store';
import { AnswerRow } from './AnswerRow';
import { areShortAnswers } from './areShortAnswers';

type PickParams = {
  readonly answer: string;
};

type PressParams = PickParams & {
  readonly event: MouseEvent<HTMLElement>;
};

type KeyParams = {
  readonly event: KeyboardEvent<HTMLElement>;
};

type Props = {
  readonly answers: ReadonlyArray<string>;
  readonly recommended: string;
  readonly picked: ReadonlyArray<string> | null;
  readonly hasOwnText: boolean;
  readonly onPick: (params: PickParams) => void;
  readonly onAnswer: () => void;
};

export const QuestionAnswers = ({
  answers,
  recommended,
  picked,
  hasOwnText,
  onPick,
  onAnswer,
}: Props) => {
  const isMany = picked !== null;
  const press = ({ event, answer }: PressParams): void => {
    if (isMany || event.detail <= 1) {
      onPick({ answer });
    }
  };
  const answerOnEnter = ({ event }: KeyParams): void => {
    if (!isMany || event.key !== 'Enter' || event.metaKey || event.ctrlKey || event.altKey) {
      return;
    }
    if (!hearsKeys({ state: useAppStore.getState(), element: event.currentTarget })) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) {
      onAnswer();
    }
  };
  if (!isMany && areShortAnswers({ answers })) {
    return (
      <div role="group" aria-label="Answers" className="flex min-w-0 flex-wrap gap-tight">
        {answers.map((entry, index) => (
          <Button
            key={entry}
            dir="auto"
            size="md"
            data-answer={String(index + 1)}
            variant={entry === recommended && !hasOwnText ? 'primary' : 'secondary'}
            className="h-auto min-h-8 max-w-full py-1 wrap-anywhere whitespace-normal"
            {...(entry === recommended && { title: 'Recommended' })}
            onClick={(event) => press({ event, answer: entry })}
          >
            {entry}
          </Button>
        ))}
      </div>
    );
  }
  return (
    <div
      role="group"
      aria-label={isMany ? 'Pick one or more answers' : 'Answers'}
      onKeyDown={(event) => answerOnEnter({ event })}
      className="relative -left-3 flex w-[calc(100%+24px)] flex-col gap-0.5"
    >
      {answers.map((entry, index) => (
        <AnswerRow
          key={entry}
          answer={entry}
          number={index + 1}
          isRecommended={entry === recommended}
          isPicked={isMany ? picked.includes(entry) : null}
          onPress={(event) => press({ event, answer: entry })}
        />
      ))}
    </div>
  );
};
