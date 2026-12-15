import type { SessionId } from '@goodboy/types';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { leadAgentOf } from './leadAgentOf';
import { stopOrContinueAgent } from './stopOrContinueAgent';

type LeadArgs = {
  readonly session: SessionId;
};

const NO_LEAD = 'This session has no Lead.';

export const LEAD_CONTINUE: AnyVoiceCommand = commandFromStoreWrite<LeadArgs>({
  command: {
    id: 'lead.continue',
    area: 'lead',
    page: 'anywhere',
    args: { session: { kind: 'session' } },
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ['riprendi il Lead', 'fai continuare il Lead'],
      en: ['continue the lead', 'resume the lead'],
    },
    pre: ({ args, state }) =>
      leadAgentOf({ state, sessionId: args.session }) === null ? { reason: NO_LEAD } : null,
    describe: () => 'Continue the Lead',
    run: async ({ args, env }) => {
      const agentId = leadAgentOf({ state: env.getState(), sessionId: args.session });
      return agentId === null
        ? { isOk: false, reason: NO_LEAD }
        : stopOrContinueAgent({ env, sessionId: args.session, agentId, kind: 'continueAgent' });
    },
  },
});
