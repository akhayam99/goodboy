import { AUTO_RUN_LEDGER_CHARS, AUTO_RUN_LEDGER_REFUSED_MAX } from './limits';
import { NOTED_INTRO, NOTED_SOURCE } from '../notedFrame';
import { saidLineOf } from '../saidLineOf';
import { untrustedBlock } from '../untrustedBlock';
import { oneLine } from './oneLine';

export const RUN_LEDGER_HEADER = 'RUN LEDGER';

export type RunLedgerStepState =
  'done' | 'running' | 'blocked' | 'not finished' | 'dropped' | 'not started';

export type RunLedgerStep = Readonly<{
  id: string;
  title: string;
  state: RunLedgerStepState;
}>;

export type RunLedgerDone = Readonly<{
  delegationId: string;
  role: string;
  title: string;
  outcome: string;
  artifactIds: ReadonlyArray<string>;
}>;

export type RunLedgerRefusal = Readonly<{
  code: string;
  action: string;
  text: string;
}>;

export type RunLedgerParams = Readonly<{
  goal: string;
  isGoalOld?: boolean;
  steps: ReadonlyArray<RunLedgerStep>;
  done: ReadonlyArray<RunLedgerDone>;
  decided: ReadonlyArray<string>;
  noted?: ReadonlyArray<string>;
  open: ReadonlyArray<string>;
  refused: ReadonlyArray<RunLedgerRefusal>;
}>;

const GOAL_CHARS = 200;
const STEP_TITLE_CHARS = 60;
const DECIDED_CHARS = 160;
const DECIDED_MAX = 8;
const OPEN_CHARS = 160;
const REFUSED_CHARS = 140;
const DONE_TITLE_CHARS = 60;
const DONE_OUTCOME_CHARS = 100;
const DONE_SHORT_OUTCOME_CHARS = 40;

type SectionParams = {
  readonly name: string;
  readonly lines: ReadonlyArray<string>;
};

const ledgerSectionOf = ({ name, lines }: SectionParams): ReadonlyArray<string> =>
  lines.length === 0 ? [] : [name, ...lines];

type StepLineParams = {
  readonly step: RunLedgerStep;
};

const ledgerStepLineOf = ({ step }: StepLineParams): string =>
  `- ${step.id} ${oneLine({ text: step.title, max: STEP_TITLE_CHARS })}: ${step.state}`;

type DoneLineParams = {
  readonly entry: RunLedgerDone;
  readonly isShort: boolean;
};

const doneLineOf = ({ entry, isShort }: DoneLineParams): string => {
  const outcome = oneLine({
    text: entry.outcome,
    max: isShort ? DONE_SHORT_OUTCOME_CHARS : DONE_OUTCOME_CHARS,
  });
  if (isShort) {
    return `- ${entry.delegationId} ${entry.role}: ${outcome}`;
  }
  const artifacts = entry.artifactIds.length === 0 ? '' : ` [${entry.artifactIds.join(', ')}]`;
  return `- ${entry.delegationId} ${entry.role} "${oneLine({ text: entry.title, max: DONE_TITLE_CHARS })}": ${outcome}${artifacts}`;
};

type DoneLinesParams = {
  readonly done: ReadonlyArray<RunLedgerDone>;
  readonly room: number;
};

const doneLinesOf = ({ done, room }: DoneLinesParams): ReadonlyArray<string> => {
  const kept: string[] = [];
  let used = 0;
  let omitted = 0;
  for (const entry of [...done].reverse()) {
    const full = doneLineOf({ entry, isShort: false });
    const short = doneLineOf({ entry, isShort: true });
    const line = used + full.length + 1 <= room ? full : short;
    if (used + line.length + 1 > room) {
      omitted += 1;
      continue;
    }
    kept.unshift(line);
    used += line.length + 1;
  }
  return omitted === 0 ? kept : [`- ${omitted} earlier agents are not listed`, ...kept];
};

type LinesParams = {
  readonly lines: ReadonlyArray<string>;
};

const decidedLinesOf = ({ lines }: LinesParams): ReadonlyArray<string> =>
  lines.slice(-DECIDED_MAX).map((line) => `- ${oneLine({ text: line, max: DECIDED_CHARS })}`);

const notedBlocksOf = ({ lines }: LinesParams): ReadonlyArray<string> =>
  lines.length === 0
    ? []
    : [untrustedBlock({ source: NOTED_SOURCE, text: decidedLinesOf({ lines }).join('\n') })];

export const runLedgerOf = ({
  goal,
  isGoalOld = false,
  steps,
  done,
  decided,
  noted = [],
  open,
  refused,
}: RunLedgerParams): string => {
  const head = [
    RUN_LEDGER_HEADER,
    ...(goal.trim() === ''
      ? []
      : [
          `${isGoalOld ? 'FIRST ASK' : 'GOAL'}: ${saidLineOf({ text: goal, max: GOAL_CHARS, quoteMax: GOAL_CHARS })}`,
        ]),
    ...ledgerSectionOf({ name: 'PLAN', lines: steps.map((step) => ledgerStepLineOf({ step })) }),
  ];
  const tail = [
    ...ledgerSectionOf({
      name: 'DECIDED BY THE USER',
      lines: decidedLinesOf({ lines: decided }),
    }),
    ...ledgerSectionOf({ name: NOTED_INTRO, lines: notedBlocksOf({ lines: noted }) }),
    ...ledgerSectionOf({
      name: 'OPEN',
      lines: open.map((line) => `- ${oneLine({ text: line, max: OPEN_CHARS })}`),
    }),
    ...ledgerSectionOf({
      name: 'REFUSED',
      lines: refused
        .slice(-AUTO_RUN_LEDGER_REFUSED_MAX)
        .map(
          (entry) =>
            `- ${entry.action} (${entry.code}): ${oneLine({ text: entry.text, max: REFUSED_CHARS })}`,
        ),
    }),
  ];
  const fixed = [...head, ...tail].join('\n').length;
  const room = Math.max(0, AUTO_RUN_LEDGER_CHARS - fixed - 'DONE'.length - 2);
  const doneLines = ledgerSectionOf({ name: 'DONE', lines: doneLinesOf({ done, room }) });
  return [...head, ...doneLines, ...tail].join('\n');
};
