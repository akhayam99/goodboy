import type { SessionId } from '@goodboy/types';
import { decidePorts } from '../../companion/actions/decidePorts';
import { requestPlanChanges } from '../../companion/actions/requestPlanChanges';
import type { ResolvedArgs } from '../resolvedArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { decideBaseOf, outcomeOfHandler } from './decideShim';
import { pendingPlanOf } from './pendingPlanOf';
import { SEEN_CHANGED } from './seenChanged';
import { seenNumberOf } from './seenNumberOf';
import { seenTextOf } from './seenTextOf';

type ChangesArgs = {
  readonly session: SessionId;
  readonly text: string;
};

const NO_PLAN = 'No plan is waiting for approval.';

export const PLAN_REQUEST_CHANGES: AnyVoiceCommand = commandFromStoreWrite<ChangesArgs>({
  command: {
    id: 'plan.requestChanges',
    area: 'lead',
    page: 'anywhere',
    args: { session: { kind: 'session' }, text: { kind: 'text' } },
    effect: 'send',
    risk: 'confirm',
    undo: 'none',
    verb: 'Send',
    phrases: {
      it: ['chiedi modifiche al piano', 'il piano va cambiato'],
      en: ['ask for changes to the plan', 'change the plan'],
    },
    pre: ({ args, state }) => {
      if (pendingPlanOf({ state, sessionId: args.session }) === null) {
        return { reason: NO_PLAN };
      }
      return args.text.trim() === '' ? { reason: 'Say what to change.' } : null;
    },
    seen: ({ args, state }): ResolvedArgs => {
      const plan = pendingPlanOf({ state, sessionId: args.session });
      return plan === null ? {} : { planId: plan.planId, revision: plan.revision };
    },
    describe: ({ args }) => `Ask for plan changes: ${args.text.trim()}`,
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
      const result = await requestPlanChanges({
        action: {
          ...base,
          kind: 'requestPlanChanges',
          planId,
          seenPlanVersion: revision,
          text: args.text.trim(),
        },
        getStore: env.getState,
        ports: decidePorts,
      });
      return outcomeOfHandler({ result, touched: [{ kind: 'session', id: args.session }] });
    },
  },
});
