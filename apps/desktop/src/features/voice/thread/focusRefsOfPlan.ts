import type { VoiceFocusRef } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import type { Plan, PlanStep } from '../../commands/plan';
import { entriesOf } from '../../commands/resolve/entriesOf';
import { objectKindOf } from '../../commands/resolve/objectKindOf';
import { valueKeyOf } from '../../commands/resolve/valueKeyOf';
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

const refOf = ({ touched, state, now }: LabelParams): VoiceFocusRef | null => {
  const kind = objectKindOf({ kind: touched.kind });
  if (kind === null || !FOCUS_KINDS.has(kind)) {
    return null;
  }
  const entry = entriesOf({ kind, state, now, choices: [], agentId: null }).find(
    (candidate) => valueKeyOf({ value: candidate.value }) === touched.id,
  );
  return entry === undefined ? null : { kind, id: touched.id, label: entry.label };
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
