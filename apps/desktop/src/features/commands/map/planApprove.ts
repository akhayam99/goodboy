import type { SessionId } from '@goodboy/types';
import { approvePlan } from '../../companion/actions/approvePlan';
import { decidePorts } from '../../companion/actions/decidePorts';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { decideBaseOf, outcomeOfHandler } from './decideShim';
import { pendingPlanOf } from './pendingPlanOf';

type PlanArgs = {
  readonly session: SessionId;
};

const NO_PLAN = 'No plan is waiting for approval.';

export const PLAN_APPROVE: AnyVoiceCommand = commandFromStoreWrite<PlanArgs>({
  command: {
    id: 'plan.approve',
    area: 'lead',
    page: 'anywhere',
    args: { session: { kind: 'session' } },
    effect: 'spend',
    risk: 'confirm',
    undo: 'none',
    verb: 'Approve',
    phrases: {
      it: ['approva il piano', 'il piano va bene'],
      en: ['approve the plan', 'the plan looks good'],
    },
    pre: ({ args, state }) =>
      pendingPlanOf({ state, sessionId: args.session }) === null ? { reason: NO_PLAN } : null,
    describe: () => 'Approve the plan',
    run: async ({ args, env }) => {
      const state = env.getState();
      const plan = pendingPlanOf({ state, sessionId: args.session });
      const base = decideBaseOf({ state, sessionId: args.session, kind: 'approvePlan' });
      if (plan === null || base === null) {
        return { isOk: false, reason: NO_PLAN };
      }
      const result = await approvePlan({
        action: {
          ...base,
          kind: 'approvePlan',
          planId: plan.planId,
          seenPlanVersion: plan.revision,
        },
        getStore: env.getState,
        ports: decidePorts,
      });
      return outcomeOfHandler({ result, touched: [{ kind: 'session', id: args.session }] });
    },
  },
});
