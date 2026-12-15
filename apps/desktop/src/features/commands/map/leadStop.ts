import type { SessionId } from '@goodboy/types';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { leadAgentOf } from './leadAgentOf';
import { stopOrContinueAgent } from './stopOrContinueAgent';

type LeadArgs = {
  readonly session: SessionId;
};

const NO_LEAD = 'This session has no Lead.';

export const LEAD_STOP: AnyVoiceCommand = commandFromStoreWrite<LeadArgs>({
  command: {
    id: 'lead.stop',
    area: 'lead',
    page: 'anywhere',
    args: { session: { kind: 'session' } },
    effect: 'write',
    risk: 'act',
    undo: { inverse: 'lead.continue' },
    phrases: {
      it: ['ferma il Lead', 'stoppa il Lead'],
      en: ['stop the lead', 'pause the lead'],
    },
    pre: ({ args, state }) =>
      leadAgentOf({ state, sessionId: args.session }) === null ? { reason: NO_LEAD } : null,
    describe: () => 'Stop the Lead',
    run: async ({ args, env }) => {
      const agentId = leadAgentOf({ state: env.getState(), sessionId: args.session });
      if (agentId === null) {
        return { isOk: false, reason: NO_LEAD };
      }
      const outcome = await stopOrContinueAgent({
        env,
        sessionId: args.session,
        agentId,
        kind: 'stopAgent',
      });
      return outcome.isOk ? { ...outcome, inverse: { args: { session: args.session } } } : outcome;
    },
  },
});
