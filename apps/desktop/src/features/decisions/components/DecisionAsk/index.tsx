import { useContext, useState, type ReactNode } from 'react';
import { ChoiceRows, DecisionCard, type ChoiceRowOption, type Tone } from '@goodboy/ui';
import { DecisionListContext } from '../../decisionListContext';
import { useDeskDecision } from '../../hooks/useDeskDecision';
import { DecisionActs, type DecisionMain, type DecisionQuiet } from '../DecisionActs';
import { DecisionWaiting } from '../DecisionWaiting';

type AnswerParams = {
  readonly value: string | null;
};

type Props = {
  readonly id: string;
  readonly asker: string;
  readonly question: string;
  readonly short: string;
  readonly detail?: ReactNode;
  readonly tone?: Tone;
  readonly choices?: ReadonlyArray<ChoiceRowOption>;
  readonly preset?: string | null;
  readonly main: DecisionMain | null;
  readonly quiet?: ReadonlyArray<DecisionQuiet>;
  readonly menu?: ReactNode;
  readonly isKeyAllowed: boolean;
  readonly status?: string | null;
  readonly error?: string | null;
  readonly look?: 'page' | 'row';
  readonly children?: ReactNode;
  readonly onPick?: (params: AnswerParams) => void;
  readonly onAnswer: (params: AnswerParams) => void;
};

const NO_CHOICES: ReadonlyArray<ChoiceRowOption> = [];
const NO_QUIET: ReadonlyArray<DecisionQuiet> = [];

export const DecisionAsk = ({
  id,
  asker,
  question,
  short,
  detail = null,
  tone = 'warning',
  choices = NO_CHOICES,
  preset = null,
  main,
  quiet = NO_QUIET,
  menu = null,
  isKeyAllowed,
  status = null,
  error = null,
  look = 'page',
  children,
  onPick,
  onAnswer,
}: Props) => {
  const list = useContext(DecisionListContext);
  const [picked, setPicked] = useState<string | null>(null);
  const isChoice = choices.length > 0;
  const marked = choices.find((choice) => choice.value === picked)?.value ?? preset;
  const isOpen = list === null || list.openId === null || list.openId === id;
  const isBusy = main?.isBusy === true;
  const canAnswer = main !== null && !main.isDisabled && !isBusy && (!isChoice || marked !== null);
  const pick = ({ value }: AnswerParams): void => {
    setPicked(value);
    onPick?.({ value: value ?? preset });
  };
  const { cardRef, isKeyLive, onKeyDown } = useDeskDecision({
    id,
    short,
    isOpen,
    decision: {
      choiceCount: isBusy ? 0 : choices.length,
      isKeyAllowed,
      canAnswer,
      hasMark: picked !== null,
      mark: ({ index }) => pick({ value: choices[index]?.value ?? null }),
      clear: () => pick({ value: null }),
      answer: () => onAnswer({ value: marked }),
    },
  });
  if (!isOpen) {
    return (
      <DecisionWaiting
        id={id}
        question={question}
        look={look}
        onChoose={() => list.choose({ id })}
      />
    );
  }
  return (
    <DecisionCard
      cardRef={cardRef}
      asker={asker}
      question={question}
      detail={detail}
      tone={tone}
      count={list === null || list.count < 2 ? null : `1 of ${list.count}`}
      status={status}
      error={error}
      dataAttributes={{ 'data-decision': id }}
      onKeyDown={onKeyDown}
      actions={
        <DecisionActs
          main={main === null ? null : { ...main, isDisabled: main.isDisabled || !canAnswer }}
          quiet={quiet}
          menu={menu}
          isChoice={isChoice}
          isKeyShown={isKeyAllowed}
          isKeyLive={isKeyLive}
          onMain={() => onAnswer({ value: marked })}
        />
      }
    >
      {children}
      {isChoice ? (
        <ChoiceRows
          ariaLabel={question}
          options={choices}
          value={marked}
          isDisabled={isBusy}
          onChange={pick}
        />
      ) : null}
    </DecisionCard>
  );
};
