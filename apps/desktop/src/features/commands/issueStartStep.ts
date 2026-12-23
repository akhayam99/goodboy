import type { PlanInputStep } from './plan';
import type { RawArg } from './rawArgs';

type Params = {
  readonly step: PlanInputStep;
  readonly text?: string;
};

type ValueParams = {
  readonly value: RawArg | undefined;
};

type TextParams = {
  readonly text: string;
};

const STARTS: ReadonlySet<string> = new Set(['session.start', 'session.create']);

const ISSUE_KEY = /^[a-z][a-z0-9]{0,9}-\d{1,6}$/iu;

const NOT_A_WORD = /[^\p{L}\p{N}-]+/u;

const AROUND: ReadonlySet<string> = new Set([
  'a',
  'an',
  'che',
  'con',
  'da',
  'dal',
  'del',
  'di',
  'for',
  'from',
  'github',
  'gitlab',
  'il',
  'in',
  'is',
  'issue',
  'jira',
  'la',
  'linear',
  'lo',
  'of',
  'on',
  'per',
  'sentry',
  'su',
  'sul',
  'task',
  'that',
  'the',
  'ticket',
  'with',
  'è',
]);

const NO_START: ReadonlyArray<string> = [
  'senza partire',
  'senza avviar',
  'senza farla partire',
  'non partire',
  'non avviar',
  'non farla partire',
  'without starting',
  "don't start",
  'not start',
];

const isNoStart = ({ text }: TextParams): boolean => {
  const said = text.toLowerCase().replaceAll('’', "'");
  return NO_START.some((words) => said.includes(words));
};

const saidTextOf = ({ value }: ValueParams): string | null => {
  if (typeof value === 'string') {
    return value;
  }
  return typeof value === 'object' && 'spoken' in value ? value.spoken : null;
};

const onlyIssueKeyOf = ({ text }: TextParams): string | null => {
  const words = text.split(NOT_A_WORD).filter((word) => word !== '');
  const keys = words.filter((word) => ISSUE_KEY.test(word));
  const [key] = keys;
  if (keys.length !== 1 || key === undefined) {
    return null;
  }
  return words.every((word) => word === key || AROUND.has(word.toLowerCase())) ? key : null;
};

export const issueStartStep = ({ step, text = '' }: Params): PlanInputStep => {
  if (!STARTS.has(step.commandId) || step.args['workflow'] !== undefined) {
    return step;
  }
  const { project, goal } = step.args;
  const goalText = saidTextOf({ value: goal })?.trim() ?? '';
  const projectText = saidTextOf({ value: project }) ?? '';
  const goalKey = onlyIssueKeyOf({ text: goalText });
  const projectKey = onlyIssueKeyOf({ text: projectText });
  const key = goalKey ?? (goalText === '' ? projectKey : null);
  if (key === null) {
    return step;
  }
  const hasProject = project !== undefined && projectKey === null;
  if (step.commandId === 'session.create' && (hasProject || isNoStart({ text }))) {
    return step;
  }
  return {
    commandId: 'record.launch',
    args: {
      record: { spoken: key },
      ...(hasProject ? { project } : {}),
    },
    ...(step.onlyIf === undefined ? {} : { onlyIf: step.onlyIf }),
  };
};
