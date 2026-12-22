import type { VoiceFocusRef } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import type { Plan, PlanStep } from '../../commands/plan';
import { valueKeyOf } from '../../commands/resolve/valueKeyOf';
import type { TouchedId } from '../../commands/stepOutcome';
import type { AnyVoiceCommand } from '../../commands/voiceCommand';
import { focusRefOf } from './focusRefOf';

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

const idsOfStep = ({ step, commands }: StepParams): ReadonlyArray<TouchedId> => {
  const touched = step.outcome !== null && step.outcome.isOk ? step.outcome.touched : [];
  const schema = commands.find((command) => command.id === step.commandId)?.args ?? {};
  const resolved = Object.entries(step.resolved ?? {}).flatMap(([name, value]) => {
    const kind = schema[name]?.kind;
    return kind === undefined ? [] : [{ kind, id: valueKeyOf({ value }) }];
  });
  return [...touched, ...resolved];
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
      const ref = focusRefOf({ touched, state, now });
      return ref === null ? [] : [ref];
    });
