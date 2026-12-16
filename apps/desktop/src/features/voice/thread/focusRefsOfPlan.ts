import type { VoiceFocusRef } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import type { Plan, PlanStep } from '../../commands/plan';
import { entriesOf } from '../../commands/resolve/entriesOf';
import { OBJECT_ARG_KINDS } from '../../commands/resolve/objectArgKinds';
import { valueKeyOf } from '../../commands/resolve/valueKeyOf';
import { trackerItemsOf } from '../../commands/answers/trackerItemsOf';
import { trackerPrValueOf } from '../../commands/answers/trackerPrValueOf';
import { thingRefOf } from '../../commands/answers/thingRefOf';
import type { TouchedId } from '../../commands/stepOutcome';
import type { AnyVoiceCommand } from '../../commands/voiceCommand';
import { FOCUS_KINDS } from './focusKinds';

type Params = {
  readonly plan: Plan;
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly state: AppStore;
  readonly now: number;
};

type StepParams = {
  readonly step: PlanStep;
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
};

type LabelParams = {
  readonly touched: TouchedId;
  readonly state: AppStore;
  readonly now: number;
};

const idsOfStep = ({ step, commands }: StepParams): ReadonlyArray<TouchedId> => {
  const touched = step.outcome !== null && step.outcome.isOk ? step.outcome.touched : [];
  const schema = commands.find((command) => command.id === step.commandId)?.args ?? {};
  const resolved = Object.entries(step.resolved ?? {}).flatMap(([name, value]) => {
    const kind = schema[name]?.kind;
    return kind === undefined ? [] : [{ kind, id: valueKeyOf({ value }) }];
  });
  return [...touched, ...resolved];
};

type RealParams = {
  readonly touched: TouchedId;
  readonly state: AppStore;
};

type Real = {
  readonly kind: string;
  readonly id: string;
};

const realOf = ({ touched, state }: RealParams): Real | null => {
  if (touched.kind !== 'thing') {
    return touched;
  }
  const thing = thingRefOf({ value: touched.id });
  if (thing === null || thing.kind !== 'pullRequest') {
    return thing;
  }
  const item = trackerItemsOf({ state }).find(({ record }) => record.key === thing.id);
  const value = item === undefined ? null : trackerPrValueOf({ record: item.record });
  return value === null ? null : { kind: 'pullRequest', id: `${value.repo}#${value.number}` };
};

const refOf = ({ touched, state, now }: LabelParams): VoiceFocusRef | null => {
  const real = realOf({ touched, state });
  const kind = OBJECT_ARG_KINDS.find((candidate) => candidate === real?.kind) ?? null;
  if (real === null || kind === null || !FOCUS_KINDS.has(kind)) {
    return null;
  }
  const entry = entriesOf({ kind, state, now, choices: [], agentId: null }).find(
    (candidate) => valueKeyOf({ value: candidate.value }) === real.id,
  );
  const trackerTask =
    kind === 'task' && entry === undefined
      ? trackerItemsOf({ state }).find(({ record }) => record.key === real.id)
      : undefined;
  const label = entry?.label ?? trackerTask?.record.title ?? null;
  return label === null ? null : { kind, id: real.id, label };
};

export const focusRefsOfPlan = ({
  plan,
  commands,
  state,
  now,
}: Params): ReadonlyArray<VoiceFocusRef> =>
  [...plan.steps]
    .filter((step) => step.status === 'done' || step.resolved !== null)
    .reverse()
    .flatMap((step) => idsOfStep({ step, commands }))
    .flatMap((touched) => {
      const ref = refOf({ touched, state, now });
      return ref === null ? [] : [ref];
    });
