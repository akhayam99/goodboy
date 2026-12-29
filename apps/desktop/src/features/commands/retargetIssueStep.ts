import type { VoiceFocusRef } from '@goodboy/types';
import type { AppStore } from '../../store/store';
import { trackerItemsOf } from './answers/trackerItemsOf';
import { issueStartStep } from './issueStartStep';
import type { PlanInputStep } from './plan';
import type { RawArg } from './rawArgs';
import { deixisOf } from './resolve/deixisOf';
import { focusValueOf } from './resolve/focusValueOf';
import { listedValueOf } from './resolve/listedValueOf';

type Params = {
  readonly step: PlanInputStep;
  readonly state: AppStore;
  readonly text?: string;
  readonly focus?: ReadonlyArray<VoiceFocusRef>;
};

type Twin = {
  readonly from: string;
  readonly arg: string;
  readonly to: string;
  readonly toArg: string;
  readonly when: 'notLinked' | 'linked' | 'issueKey';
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

type PointedParams = MatchParams & {
  readonly focus: ReadonlyArray<VoiceFocusRef>;
};

type MoveParams = PointedParams & {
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
];

const TASK_NOUN = /\b(?:task|issue|ticket)\b/iu;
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

const isSessionTitle = ({ spoken, state }: MatchParams): boolean => {
  const key = spokenIssueKeyOf({ spoken });
  if (key === null) {
    return false;
  }
  const linked = Object.values(state.sessionExternalTasks).flatMap((list) => list ?? []);
  const issues = [...linked, ...trackerItemsOf({ state }).map(({ record }) => record)];
  return (
    !issues.some(({ identifier }) => identifier?.toLowerCase() === key) &&
    state.sessions.some(({ goal }) => goal.toLowerCase().includes(key))
  );
};

const isNamedObject = ({ spoken }: TextParams): boolean =>
  spokenIssueKeyOf({ spoken }) !== null || spoken.split(/\s+/u).length > 2;

const isPointedRecord = ({ spoken, state, focus }: PointedParams): boolean => {
  const base = { kind: 'record' as const, focus, state, now: Date.now() };
  const { currentSessionId } = state;
  const isOwnTask =
    currentSessionId !== null &&
    (state.sessionExternalTasks[currentSessionId] ?? []).length > 0 &&
    TASK_NOUN.test(spoken);
  const isNewestTask = focus.find((ref) => ref.listAt === undefined)?.kind === 'task';
  return (
    listedValueOf({ ...base, spoken }) !== null ||
    (!isOwnTask && isNewestTask && deixisOf({ spoken }) !== null && focusValueOf(base) !== null)
  );
};

const isMove = ({ twin, spoken, state, focus }: MoveParams): boolean => {
  if (twin.when === 'issueKey') {
    return spokenIssueKeyOf({ spoken }) !== null && !isSessionTitle({ spoken, state });
  }
  if (twin.when === 'linked') {
    return isLinked({ spoken, state });
  }
  return (
    isPointedRecord({ spoken, state, focus }) ||
    (isNamedObject({ spoken }) && !isLinked({ spoken, state }))
  );
};

export const retargetIssueStep = ({
  step: said,
  state,
  text,
  focus = [],
}: Params): PlanInputStep => {
  const step = issueStartStep({ step: said, ...(text === undefined ? {} : { text }) });
  const twin = TWINS.find((candidate) => candidate.from === step.commandId);
  if (twin === undefined) {
    return step;
  }
  const spoken = spokenOf({ value: step.args[twin.arg] });
  if (spoken === null) {
    return step;
  }
  if (!isMove({ twin, spoken, state, focus })) {
    return step;
  }
  const { [twin.arg]: moved, ...rest } = step.args;
  return {
    ...step,
    commandId: twin.to,
    args: moved === undefined ? rest : { ...rest, [twin.toArg]: moved },
  };
};
