import type { SessionId } from '@goodboy/types';
import { decidePorts } from '../../companion/actions/decidePorts';
import { requestPlanChanges } from '../../companion/actions/requestPlanChanges';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { decideBaseOf, outcomeOfHandler } from './decideShim';
import { pendingPlanOf } from './pendingPlanOf';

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
    pre: ({ args, state }) =>
      pendingPlanOf({ state, sessionId: args.session }) === null
        ? { reason: NO_PLAN }
        : args.text.trim() === ''
          ? { reason: 'Say what to change.' }
          : null,
    describe: ({ args }) => `Ask for plan changes: ${args.text.trim()}`,
    run: async ({ args, env }) => {
      const state = env.getState();
      const plan = pendingPlanOf({ state, sessionId: args.session });
      const base = decideBaseOf({ state, sessionId: args.session, kind: 'requestPlanChanges' });
      if (plan === null || base === null) {
        return { isOk: false, reason: NO_PLAN };
      }
      const result = await requestPlanChanges({
        action: {
          ...base,
          kind: 'requestPlanChanges',
          planId: plan.planId,
          seenPlanVersion: plan.revision,
          text: args.text.trim(),
        },
        getStore: env.getState,
        ports: decidePorts,
      });
      return outcomeOfHandler({ result, touched: [{ kind: 'session', id: args.session }] });
    },
  },
});
