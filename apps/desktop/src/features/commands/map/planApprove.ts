import { approvePlan } from '../../companion/actions/approvePlan';
import { decidePorts } from '../../companion/actions/decidePorts';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { decideBaseOf, outcomeOfHandler } from './decideShim';
import type { LeadArgs } from './leadArgs';
import { planBlockOf } from './planBlockOf';
import { planNameOf } from './planNameOf';
import { planSeenOf } from './planSeenOf';
import { SEEN_CHANGED } from './seenChanged';
import { seenNumberOf } from './seenNumberOf';
import { seenTextOf } from './seenTextOf';

const NO_PLAN = 'No plan is waiting for approval.';

export const PLAN_APPROVE: AnyVoiceCommand = commandFromStoreWrite<LeadArgs>({
  command: {
    id: 'plan.approve',
    area: 'lead',
    page: 'anywhere',
    args: { session: { kind: 'session' }, lead: { kind: 'lead' } },
    effect: 'spend',
    risk: 'confirm',
    undo: 'none',
    verb: 'Approve',
    phrases: {
      it: ['approva il piano', 'il piano va bene'],
      en: ['approve the plan', 'the plan looks good'],
    },
    pre: planBlockOf,
    seen: planSeenOf,
    describe: ({ args, state }) => `Approve ${planNameOf({ args, state })}`,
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
