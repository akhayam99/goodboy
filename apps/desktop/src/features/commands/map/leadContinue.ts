import { agentStateOf } from '../../companion/actions/targets';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import type { LeadArgs } from './leadArgs';
import { leadOfOtherSession } from './leadOfOtherSession';
import { seenTextOf } from './seenTextOf';
import { sessionLabelOf } from './sessionLabelOf';
import { stopOrContinueAgent } from './stopOrContinueAgent';

export const LEAD_CONTINUE: AnyVoiceCommand = commandFromStoreWrite<LeadArgs>({
  command: {
    id: 'lead.continue',
    area: 'lead',
    page: 'anywhere',
    args: { session: { kind: 'session' }, lead: { kind: 'lead' } },
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ['riprendi il Lead', 'fai continuare il Lead', "di' al Lead di andare avanti"],
      en: ['continue the lead', 'resume the lead', 'tell the lead to carry on'],
    },
    pre: leadOfOtherSession,
    seen: ({ args, state }) => ({
      agentState: agentStateOf({ store: state, sessionId: args.session, agentId: args.lead }),
    }),
    describe: ({ args, state }) =>
      `Continue the Lead of ${sessionLabelOf({ state, sessionId: args.session })}`,
    run: async ({ args, env, seen, key }) =>
      stopOrContinueAgent({
        env,
        sessionId: args.session,
        agentId: args.lead,
        kind: 'continueAgent',
        seenState: seenTextOf({ seen, name: 'agentState' }),
        key,
      }),
  },
});
