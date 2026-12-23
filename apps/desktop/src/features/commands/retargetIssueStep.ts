import type { AppStore } from '../../store/store';
import { recordSessionId } from '../inbox/recordSessionId';
import { issueStartStep } from './issueStartStep';
import type { PlanInputStep } from './plan';
import type { RawArg } from './rawArgs';

type Params = {
  readonly step: PlanInputStep;
  readonly state: AppStore;
  readonly text?: string;
};

type Twin = {
  readonly from: string;
  readonly arg: string;
  readonly to: string;
  readonly toArg: string;
  readonly when: 'notLinked' | 'linked' | 'issueKey' | 'started';
  readonly isArgAlone?: boolean;
};

type SpokenParams = {
  readonly value: RawArg | undefined;
};

type TextParams = {
  readonly spoken: string;
};

type MatchParams = TextParams & {
  readonly state: AppStore;
};

type MoveParams = MatchParams & {
  readonly twin: Twin;
};

const TWINS: ReadonlyArray<Twin> = [
  { from: 'task.open', arg: 'task', to: 'record.open', toArg: 'record', when: 'notLinked' },
  {
    from: 'task.openInTracker',
    arg: 'task',
    to: 'record.openInProvider',
    toArg: 'record',
    when: 'notLinked',
  },
  { from: 'record.open', arg: 'record', to: 'task.open', toArg: 'task', when: 'linked' },
  {
    from: 'record.openInProvider',
    arg: 'record',
    to: 'task.openInTracker',
    toArg: 'task',
    when: 'linked',
  },
  {
    from: 'session.open',
    arg: 'session',
    to: 'record.openSession',
    toArg: 'record',
    when: 'issueKey',
  },
  {
    from: 'record.launch',
    arg: 'record',
    to: 'record.openSession',
    toArg: 'record',
    when: 'started',
    isArgAlone: true,
  },
];

const ISSUE_KEY = /\b[a-z][a-z0-9]{0,9}-\d{1,6}\b/iu;

const spokenOf = ({ value }: SpokenParams): string | null =>
  typeof value === 'object' && 'spoken' in value ? value.spoken.trim().toLowerCase() : null;

const spokenIssueKeyOf = ({ spoken }: TextParams): string | null =>
  ISSUE_KEY.exec(spoken)?.[0]?.toLowerCase() ?? null;

const isLinked = ({ spoken, state }: MatchParams): boolean => {
  const key = spokenIssueKeyOf({ spoken });
  const rows = Object.values(state.sessionExternalTasks).flatMap((list) => list ?? []);
  return rows.some((row) =>
    key === null
      ? row.title.toLowerCase().includes(spoken) && spoken.length > 3
      : row.identifier.toLowerCase() === key,
  );
};

const isStarted = ({ spoken, state }: MatchParams): boolean => {
  const key = spokenIssueKeyOf({ spoken });
  return Object.values(state.inboxRecordIndex)
    .flat()
    .some(
      (record) =>
        recordSessionId({ record }) !== null &&
        (key === null
          ? record.title.toLowerCase().includes(spoken) && spoken.length > 3
          : record.identifier.toLowerCase() === key),
    );
};

const isNamedObject = ({ spoken }: TextParams): boolean =>
  spokenIssueKeyOf({ spoken }) !== null || spoken.split(/\s+/u).length > 2;

const isMove = ({ twin, spoken, state }: MoveParams): boolean => {
  if (twin.when === 'issueKey') {
    return spokenIssueKeyOf({ spoken }) !== null;
  }
  if (twin.when === 'started') {
    return isLinked({ spoken, state }) || isStarted({ spoken, state });
  }
  if (twin.when === 'linked') {
    return isLinked({ spoken, state });
  }
  return isNamedObject({ spoken }) && !isLinked({ spoken, state });
};

export const retargetIssueStep = ({ step: said, state, text }: Params): PlanInputStep => {
  const step = issueStartStep({ step: said, ...(text === undefined ? {} : { text }) });
  const twin = TWINS.find((candidate) => candidate.from === step.commandId);
  if (twin === undefined) {
    return step;
  }
  const spoken = spokenOf({ value: step.args[twin.arg] });
  if (spoken === null) {
    return step;
  }
  if (!isMove({ twin, spoken, state })) {
    return step;
  }
  const { [twin.arg]: moved, ...rest } = step.args;
  const kept = twin.isArgAlone === true ? {} : rest;
  return {
    ...step,
    commandId: twin.to,
    args: moved === undefined ? kept : { ...kept, [twin.toArg]: moved },
  };
};
