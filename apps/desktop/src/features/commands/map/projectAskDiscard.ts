import { sendSequenceOf } from '../../companion/actions/sendSequence';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import type { LeadArgs } from './leadArgs';
import { leadOfOtherSession } from './leadOfOtherSession';
import { seenTextOf } from './seenTextOf';
import { sendVoiceMessage } from './sendVoiceMessage';
import { sessionLabelOf } from './sessionLabelOf';

const DISCARD_TEXT = 'Discard that request. Start nothing.';

export const PROJECT_ASK_DISCARD: AnyVoiceCommand = commandFromStoreWrite<LeadArgs>({
  command: {
    id: 'projectAsk.discard',
    area: 'lead',
    page: 'anywhere',
    args: { session: { kind: 'session', isScreenDefault: true }, lead: { kind: 'lead' } },
    effect: 'send',
    risk: 'confirm',
    undo: 'none',
    verb: 'Send',
    phrases: {
      it: ['no, non aggiungere quel progetto', 'lascia stare il progetto, non partire'],
      en: ["no, don't add that project", 'drop the project request and start nothing'],
    },
    pre: ({ args, state }) => leadOfOtherSession({ args, state }),
    seen: ({ args }) => ({ sendSequence: sendSequenceOf({ agentId: args.lead }) }),
    describe: ({ args, state }) =>
      `Tell the Lead of ${sessionLabelOf({ state, sessionId: args.session })}: ${DISCARD_TEXT}`,
    run: async ({ args, env, seen, key }) =>
      sendVoiceMessage({
        env,
        sessionId: args.session,
        agentId: args.lead,
        text: DISCARD_TEXT,
        seenVersion: seenTextOf({ seen, name: 'sendSequence' }),
        key,
      }),
  },
});
