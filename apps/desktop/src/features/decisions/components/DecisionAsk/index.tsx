import { useContext, useEffect, useState, type ReactNode } from 'react';
import { ChoiceRows, DecisionCard, type ChoiceRowOption, type Tone } from '@goodboy/ui';
import { DecisionDeskContext } from '../../decisionDeskContext';
import { DecisionListContext } from '../../decisionListContext';
import { useDeskDecision } from '../../hooks/useDeskDecision';
import { sayDecision } from '../../sayDecision';
import { DecisionActs, type DecisionMain, type DecisionQuiet } from '../DecisionActs';
import { DecisionWaiting } from '../DecisionWaiting';

type AnswerParams = {
  readonly value: string | null;
};

type MarkParams = {
  readonly index: number;
};

type DecisionKeys = Readonly<{
  count: number;
  onMark: (params: MarkParams) => void;
}>;

type Props = {
  readonly id: string;
  readonly asker: string;
  readonly question: string;
  readonly short: string;
  readonly detail?: ReactNode;
  readonly tone?: Tone;
  readonly choices?: ReadonlyArray<ChoiceRowOption>;
  readonly preset?: string | null;
  readonly noValue?: string;
  readonly picked?: string | null;
  readonly keys?: DecisionKeys;
  readonly main: DecisionMain | null;
  readonly quiet?: ReadonlyArray<DecisionQuiet>;
  readonly menu?: ReactNode;
  readonly isKeyAllowed: boolean;
  readonly status?: string | null;
  readonly error?: string | null;
  readonly look?: 'page' | 'row';
  readonly isFramed?: boolean;
  readonly hasOwnFold?: boolean;
  readonly isAlwaysOpen?: boolean;
  readonly foot?: ReactNode;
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
  noValue,
  picked: given,
  keys,
  main,
  quiet = NO_QUIET,
  menu = null,
  isKeyAllowed,
  status = null,
  error = null,
  look = 'page',
  isFramed = true,
  hasOwnFold = false,
  isAlwaysOpen = false,
  foot = null,
  children,
  onPick,
  onAnswer,
}: Props) => {
  const list = useContext(DecisionListContext);
  const desk = useContext(DecisionDeskContext);
  const [ownPicked, setPicked] = useState<string | null>(null);
  const picked = given === undefined ? ownPicked : given;
  const isChoice = choices.length > 0;
  const marked = choices.find((choice) => choice.value === picked)?.value ?? preset;
  const isOpen = isAlwaysOpen || list === null || list.openId === null || list.openId === id;
  const isBusy = main?.isBusy === true;
  const canAnswer = main !== null && !main.isDisabled && !isBusy && (!isChoice || marked !== null);
  const pick = ({ value }: AnswerParams): void => {
    setPicked(value);
    onPick?.({ value: value ?? preset });
  };
  const count = list?.count ?? 1;
  useEffect(() => {
    desk?.tell({ decision: { id, question, hasOwnFold } });
  }, [desk, hasOwnFold, id, question]);
  useEffect(() => {
    if (desk === null) {
      return;
    }
    sayDecision({
      scope: desk.scope,
      id,
      asker,
      question,
      choiceCount: choices.length,
      waitingCount: count,
    });
  }, [asker, choices.length, count, desk, id, question]);
  useEffect(() => {
    if (error !== null) {
      desk?.note({ id, answer: null });
    }
  }, [desk, error, id]);
  const answer = (): void => {
    const choice = choices.find((candidate) => candidate.value === marked);
    desk?.note({
      id,
      answer: {
        text: choice?.label ?? main?.label ?? '',
        isNo: marked !== null && marked === noValue,
      },
    });
    onAnswer({ value: marked });
  };
  const noted = quiet.map((act) => ({
    ...act,
    onSelect: () => {
      if (act.isNo === true) {
        desk?.note({ id, answer: { text: act.label, isNo: true } });
      }
      act.onSelect();
    },
  }));
  const { cardRef, isKeyLive, onKeyDown } = useDeskDecision({
    id,
    short,
    isOpen,
    hasMark: picked !== null,
    decision: {
      choiceCount: isBusy ? 0 : (keys?.count ?? choices.length),
      isKeyAllowed,
      canAnswer,
      mark: ({ index }) =>
        keys === undefined
          ? pick({ value: choices[index]?.value ?? null })
          : keys.onMark({ index }),
      clear: () => pick({ value: null }),
      answer,
    },
  });
  if (!isOpen && list !== null) {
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
      isFramed={isFramed}
      asker={list?.isAskerHidden === true ? null : asker}
      question={question}
      detail={detail}
      tone={tone}
      count={count < 2 ? null : `1 of ${count}`}
      status={status}
      error={error}
      dataAttributes={{ 'data-decision': id }}
      onKeyDown={onKeyDown}
      actions={
        <DecisionActs
          main={main === null ? null : { ...main, isDisabled: main.isDisabled || !canAnswer }}
          quiet={noted}
          menu={menu}
          isChoice={isChoice}
          isKeyShown={isKeyAllowed}
          isKeyLive={isKeyLive}
          onMain={answer}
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
      {foot}
    </DecisionCard>
  );
};
