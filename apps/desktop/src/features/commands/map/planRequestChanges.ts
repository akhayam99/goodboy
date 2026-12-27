import { decidePorts } from '../../companion/actions/decidePorts';
import { requestPlanChanges } from '../../companion/actions/requestPlanChanges';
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

type ChangesArgs = LeadArgs & {
  readonly text: string;
};

const NO_PLAN = 'No plan is waiting for approval.';

export const PLAN_REQUEST_CHANGES: AnyVoiceCommand = commandFromStoreWrite<ChangesArgs>({
  command: {
    id: 'plan.requestChanges',
    area: 'lead',
    page: 'anywhere',
    args: {
      session: { kind: 'session' },
      lead: { kind: 'lead' },
      text: { kind: 'text', ownWords: 'message' },
    },
    effect: 'send',
    risk: 'confirm',
    undo: 'none',
    verb: 'Send',
    phrases: {
      it: ['chiedi modifiche al piano', 'il piano va cambiato'],
      en: ['ask for changes to the plan', 'change the plan'],
    },
    pre: ({ args, state }) => {
      const blocked = planBlockOf({ args, state });
      if (blocked !== null) {
        return blocked;
      }
      return args.text.trim() === '' ? { reason: 'Say what to change.' } : null;
    },
    seen: planSeenOf,
    describe: ({ args, state }) =>
      `Ask for changes to ${planNameOf({ args, state })}: ${args.text.trim()}`,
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
