import { PLAN_PART_KIND } from '../../actions/kinds/planPart';
import type { CommandPhrases } from '../commandPhrases';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromAction } from '../wrap/commandFromAction';
import { planPartTargetOf } from './planPartTargetOf';

type PlanPartArgs = {
  readonly plan: string;
  readonly part: number;
};

type Params = {
  readonly actionId: 'planPart.open' | 'planPart.agent';
  readonly verb: string;
  readonly phrases: CommandPhrases;
  readonly unchanged: string;
};

export const planPartCommand = ({ actionId, verb, phrases, unchanged }: Params): AnyVoiceCommand =>
  commandFromAction<PlanPartArgs>({
    actions: PLAN_PART_KIND.actions,
    actionId,
    area: 'plans',
    page: 'anywhere',
    args: { plan: { kind: 'artifact' }, part: { kind: 'number' } },
    effect: 'navigate',
    undo: 'none',
    phrases,
    target: ({ args, state }) => planPartTargetOf({ state, planId: args.plan, part: args.part }),
    describe: ({ args, state }) => {
      const title =
        Object.values(state.sessionPlans)
          .flat()
          .find((plan) => plan.id === args.plan)?.title ?? 'the plan';
      return `${verb} part ${args.part} of ${title}`;
    },
    touched: ({ args }) => [{ kind: 'artifact', id: args.plan }],
    unchanged,
  });
