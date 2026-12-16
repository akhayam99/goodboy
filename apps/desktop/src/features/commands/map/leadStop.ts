import { agentStateOf } from '../../companion/actions/targets';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import type { LeadArgs } from './leadArgs';
import { leadOfOtherSession } from './leadOfOtherSession';
import { seenTextOf } from './seenTextOf';
import { sessionLabelOf } from './sessionLabelOf';
import { stopOrContinueAgent } from './stopOrContinueAgent';

export const LEAD_STOP: AnyVoiceCommand = commandFromStoreWrite<LeadArgs>({
  command: {
    id: 'lead.stop',
    area: 'lead',
    page: 'anywhere',
    args: { session: { kind: 'session' }, lead: { kind: 'lead' } },
    effect: 'write',
    risk: 'act',
    undo: { inverse: 'lead.continue' },
    restoredText: 'Lead resumed',
    phrases: {
      it: ['ferma il Lead', 'stoppa il Lead'],
      en: ['stop the lead', 'pause the lead'],
    },
    pre: leadOfOtherSession,
    seen: ({ args, state }) => ({
      agentState: agentStateOf({ store: state, sessionId: args.session, agentId: args.lead }),
    }),
    describe: ({ args, state }) =>
      `Stop the Lead of ${sessionLabelOf({ state, sessionId: args.session })}`,
    run: async ({ args, env, seen, key }) => {
      const outcome = await stopOrContinueAgent({
        env,
        sessionId: args.session,
        agentId: args.lead,
        kind: 'stopAgent',
        seenState: seenTextOf({ seen, name: 'agentState' }),
        key,
      });
      return outcome.isOk
        ? { ...outcome, inverse: { args: { session: args.session, lead: args.lead } } }
        : outcome;
    },
  },
});
