import type { SessionId } from '@goodboy/types';
import { approvePlan } from '../../companion/actions/approvePlan';
import { decidePorts } from '../../companion/actions/decidePorts';
import type { ResolvedArgs } from '../resolvedArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { decideBaseOf, outcomeOfHandler } from './decideShim';
import { pendingPlanOf } from './pendingPlanOf';
import { SEEN_CHANGED } from './seenChanged';
import { seenNumberOf } from './seenNumberOf';
import { seenTextOf } from './seenTextOf';
import { sessionLabelOf } from './sessionLabelOf';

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
    seen: ({ args, state }): ResolvedArgs => {
      const plan = pendingPlanOf({ state, sessionId: args.session });
      return plan === null ? {} : { planId: plan.planId, revision: plan.revision };
    },
    describe: ({ args, state }) =>
      `Approve the plan of ${sessionLabelOf({ state, sessionId: args.session })}`,
    run: async ({ args, env, seen, key }) => {
      const planId = seenTextOf({ seen, name: 'planId' });
      const revision = seenNumberOf({ seen, name: 'revision' });
      if (planId === null || revision === null) {
        return { isOk: false, reason: SEEN_CHANGED };
      }
      const base = decideBaseOf({ state: env.getState(), sessionId: args.session, key });
      if (base === null) {
        return { isOk: false, reason: NO_PLAN };
      }
      const result = await approvePlan({
        action: { ...base, kind: 'approvePlan', planId, seenPlanVersion: revision },
        getStore: env.getState,
        ports: decidePorts,
      });
      return outcomeOfHandler({ result, touched: [{ kind: 'session', id: args.session }] });
    },
  },
});
