import { cutAtWordOf } from '../cutAtWordOf';
import { openingSentenceOf } from '../openingSentenceOf';
import { briefStepsOf } from './briefStepsOf';
import { laidOutBriefOf } from './laidOutBriefOf';
import { PROPOSAL_STEPS_SHOWN } from './PROPOSAL_STEPS_SHOWN';

export type ProposalWords = Readonly<{
  goal: string;
  steps: ReadonlyArray<string>;
  brief: string | null;
}>;

type Params = {
  readonly goal: string | null;
  readonly outline: ReadonlyArray<string>;
  readonly task: string;
  readonly earlier: string | null;
  readonly doneWhen: string | null;
  readonly fallback: string;
};

type TextParams = {
  readonly text: string;
};

type CutParams = TextParams & {
  readonly max: number;
};

type GoalParams = TextParams & {
  readonly fallback: string;
};

const GOAL_CHARS = 200;
const STEP_CHARS = 100;
const LABEL = /^(?:goal|task|objective|obiettivo|scopo) ?: ?/i;
const LINE_MARK = /^(?:[#>*-]+ )+/;
const ADDRESS = /https?:\/\/([^\s/]+)\/\S+/g;

const isOneLineWithin = ({ text, max }: CutParams): boolean =>
  text.length <= max && !text.includes('\n');

const shortLineOf = ({ text, max }: CutParams): string => {
  const sentence = openingSentenceOf({ text: text.split('\n')[0]?.trim() ?? '' });
  return sentence.length <= max
    ? sentence
    : cutAtWordOf({ text: sentence.replace(ADDRESS, '$1/…'), max });
};

const shownStepOf = ({ text }: TextParams): string =>
  isOneLineWithin({ text, max: STEP_CHARS })
    ? text.replace(/([^.])\.$/, '$1')
    : shortLineOf({ text, max: STEP_CHARS });

const openingGoalOf = ({ text, fallback }: GoalParams): string => {
  const goal = text
    .split('\n')
    .map((line) =>
      shortLineOf({
        text: line.trim().replace(LINE_MARK, '').replace(LABEL, ''),
        max: GOAL_CHARS,
      }),
    )
    .find((line) => line !== '' && !line.endsWith(':'));
  return goal === undefined ? fallback : `${goal.charAt(0).toUpperCase()}${goal.slice(1)}`;
};

export const proposalWordsOf = ({
  goal,
  outline,
  task,
  earlier,
  doneWhen,
  fallback,
}: Params): ProposalWords => {
  const written = briefStepsOf({ text: task });
  const isWhole =
    goal === null &&
    earlier === null &&
    doneWhen === null &&
    outline.length === 0 &&
    written.steps.length === 0 &&
    isOneLineWithin({ text: task, max: GOAL_CHARS });
  if (isWhole) {
    return { goal: task === '' ? fallback : task, steps: [], brief: null };
  }
  const isGoalShown = goal !== null && isOneLineWithin({ text: goal, max: GOAL_CHARS });
  const source = outline.length > 0 ? outline : written.steps;
  const isOutlineShown =
    outline.length <= PROPOSAL_STEPS_SHOWN &&
    outline.every((text) => isOneLineWithin({ text, max: STEP_CHARS }));
  const shownGoal = isGoalShown ? goal : openingGoalOf({ text: goal ?? written.before, fallback });
  const isTaskShown = task === '' || (task === shownGoal && doneWhen === null && earlier === null);
  const parts = [
    goal === null || isGoalShown ? null : goal,
    isOutlineShown ? null : outline.map((text, index) => `${index + 1}. ${text}`).join('\n'),
    isTaskShown ? null : task,
    earlier === null ? null : `Before: ${earlier}`,
    doneWhen === null ? null : `Done when: ${doneWhen}`,
  ].filter((part): part is string => part !== null);
  return {
    goal: shownGoal,
    steps: source.map((text) => shownStepOf({ text })).filter((step) => step !== ''),
    brief: parts.length === 0 ? null : parts.map((text) => laidOutBriefOf({ text })).join('\n\n'),
  };
};
