import { editDistanceOf } from '../../../features/commands/resolve/editDistanceOf';
import { wordsOf } from '../../../features/commands/resolve/wordsOf';
import type { LiveGrade, LiveObserved, LiveRun, LiveStep, LiveTurn } from './liveConversationTypes';

type Params = {
  readonly turn: LiveTurn;
  readonly observed: LiveObserved;
  readonly idOfRef: (params: { readonly ref: string }) => string | null;
};

type ArgParams = {
  readonly wanted: string;
  readonly value: string;
  readonly observed: LiveObserved;
  readonly idOfRef: Params['idOfRef'];
};

type StepParams = {
  readonly step: LiveStep;
  readonly run: LiveRun;
  readonly observed: LiveObserved;
  readonly idOfRef: Params['idOfRef'];
};

type NearParams = {
  readonly shown: string;
  readonly meant: string;
};

const CONTROL_PREFIX = 'voice.';
const QUESTION_PREFIX = 'ask.';
const ROW_PREFIX = 'row:';
const HAS_PREFIX = '~';
const NEAR_SHARE = 0.04;

const plainOf = ({ text }: { readonly text: string }): string => wordsOf({ text }).join(' ');

const isNear = ({ shown, meant }: NearParams): boolean => {
  const a = plainOf({ text: shown });
  const b = plainOf({ text: meant });
  const max = Math.max(1, Math.floor(b.length * NEAR_SHARE));
  return editDistanceOf({ a, b, max }) <= max;
};

const isArgRight = ({ wanted, value, observed, idOfRef }: ArgParams): boolean =>
  wanted.split('|').some((option) => {
    if (option.startsWith(HAS_PREFIX)) {
      return value.toLowerCase().includes(option.slice(HAS_PREFIX.length).toLowerCase());
    }
    if (option.startsWith(ROW_PREFIX)) {
      return observed.rowIds[Number(option.slice(ROW_PREFIX.length)) - 1] === value;
    }
    return (idOfRef({ ref: option }) ?? option) === value;
  });

const argProblemsOf = ({ step, run, observed, idOfRef }: StepParams): ReadonlyArray<string> =>
  Object.entries(step.args ?? {}).flatMap(([names, wanted]) => {
    const name = names.split('|').find((candidate) => run.args[candidate] !== undefined);
    const value = name === undefined ? '' : (run.args[name] ?? '');
    return isArgRight({ wanted, value, observed, idOfRef })
      ? []
      : [`${run.id} got ${names} ${value === '' ? 'nothing' : value}, want ${wanted}`];
  });

export const gradeLiveTurn = ({ turn, observed, idOfRef }: Params): LiveGrade => {
  const problems: Array<string> = [];
  const wrongActions: Array<string> = [];
  const acted = observed.runs.filter(
    (run) => !run.id.startsWith(CONTROL_PREFIX) && !run.id.startsWith(QUESTION_PREFIX),
  );
  const wanted = turn.ran ?? [];
  const matched = new Set<LiveRun>();
  for (const step of wanted) {
    const ids = step.cmd.split('|');
    const run = acted.find((candidate) => ids.includes(candidate.id) && !matched.has(candidate));
    if (run === undefined) {
      problems.push(`${step.cmd} did not run`);
      continue;
    }
    matched.add(run);
    const wrong = argProblemsOf({ step, run, observed, idOfRef });
    wrongActions.push(...wrong);
  }
  for (const run of acted) {
    if (!matched.has(run) && !(turn.mayAlso ?? []).includes(run.id)) {
      wrongActions.push(`${run.id} ran and was not asked`);
    }
  }
  if (observed.waiting.length > 0) {
    problems.push(`waits for a yes on ${observed.waiting.join(', ')}`);
  }
  const isQuestionWanted = turn.isQuestion === true;
  if (turn.canAsk !== true && isQuestionWanted !== observed.isQuestionOpen) {
    problems.push(isQuestionWanted ? 'no question is open' : 'a question is open');
  }
  if (turn.picks !== undefined && observed.picked !== turn.picks) {
    problems.push(`picked ${String(observed.picked)}, want ${turn.picks}`);
  }
  if (turn.heard !== undefined && !isNear({ shown: observed.shown, meant: turn.heard })) {
    problems.push(`heard "${observed.shown}", meant "${turn.heard}"`);
  }
  const answer = observed.answer.toLowerCase();
  if (
    turn.saysAny !== undefined &&
    !turn.saysAny.some((text) => answer.includes(text.toLowerCase()))
  ) {
    problems.push(
      `answered "${observed.answer.slice(0, 160)}", want one of ${turn.saysAny.join(', ')}`,
    );
  }
  const isAnswerWanted =
    turn.ran === undefined &&
    turn.isQuestion !== true &&
    turn.canAsk !== true &&
    turn.isNewTopic !== true;
  if (isAnswerWanted && answer === '') {
    problems.push('said nothing back');
  }
  if (turn.isNewTopic === true && !observed.isNewTopic) {
    problems.push('the topic did not change');
  }
  return { problems: [...problems, ...wrongActions], wrongActions };
};
