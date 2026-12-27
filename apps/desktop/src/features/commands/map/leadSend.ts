import type { AnyVoiceCommand } from '../voiceCommand';
import { sendSequenceOf } from '../../companion/actions/sendSequence';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import type { LeadArgs } from './leadArgs';
import { leadOfOtherSession } from './leadOfOtherSession';
import { seenTextOf } from './seenTextOf';
import { sendVoiceMessage } from './sendVoiceMessage';
import { sessionLabelOf } from './sessionLabelOf';

type SendArgs = LeadArgs & {
  readonly text: string;
  readonly note?: string;
};

export const LEAD_SEND: AnyVoiceCommand = commandFromStoreWrite<SendArgs>({
  command: {
    id: 'lead.send',
    area: 'lead',
    page: 'anywhere',
    args: {
      session: { kind: 'session' },
      lead: { kind: 'lead' },
      text: { kind: 'text', ownWords: 'message' },
      note: { kind: 'text', isOptional: true },
    },
    effect: 'send',
    risk: 'confirm',
    undo: 'none',
    verb: 'Send',
    phrases: {
      it: [
        'chiedi al Lead di',
        'di al Lead di',
        'scrivi al Lead',
        'digli di',
        'committa queste modifiche',
      ],
      en: ['tell the lead to', 'ask the lead', 'message the lead', 'commit these changes'],
    },
    pre: ({ args, state }) => {
      const other = leadOfOtherSession({ args, state });
      if (other !== null) {
        return other;
      }
      return args.text.trim() === '' ? { reason: 'The message is empty.' } : null;
    },
    seen: ({ args }) => ({ sendSequence: sendSequenceOf({ agentId: args.lead }) }),
    describe: ({ args, state }) =>
      `Send to the Lead of ${sessionLabelOf({ state, sessionId: args.session })}: ${args.text.trim()}`,
    run: async ({ args, env, seen, key }) =>
      sendVoiceMessage({
        env,
        sessionId: args.session,
        agentId: args.lead,
        text: args.text.trim(),
        seenVersion: seenTextOf({ seen, name: 'sendSequence' }),
        key,
      }),
  },
});
