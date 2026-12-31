import { openAsks } from '../../../shared/dock/openAsks';
import type { AppStore } from '../../../store/store';
import { areWordsSaid } from '../areWordsSaid';
import { askKeyOnScreenOf } from '../askKeyOnScreenOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { otherKindOf } from './otherKindOf';

type AskArgs = {
  readonly question?: string;
  readonly about?: string;
};

type AboutParams = { readonly about: string };

type AwayParams = AboutParams & { readonly state: AppStore };

const NOTHING_OPEN = 'No Slack thread or mail is open, so nothing was asked.';

const nounOf = ({ about }: AboutParams): string =>
  about.startsWith('thread:') ? 'thread' : 'mail';

const awayReasonOf = ({ about, state }: AwayParams): string => {
  const noun = nounOf({ about });
  return askKeyOnScreenOf({ state }) === about
    ? `Ask isn't ready in this ${noun}, so nothing was asked.`
    : `That ${noun} isn't open anymore, so nothing was asked.`;
};

export const LIST_ASK: AnyVoiceCommand = commandFromStoreWrite<AskArgs>({
  command: {
    id: 'list.ask',
    area: 'slack',
    page: 'anywhere',
    args: {
      question: { kind: 'text', isOptional: true },
      about: { kind: 'text', isOptional: true, fromScreen: 'askKey' },
    },
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: [
        'chiedi su questo thread: il bug è vero?',
        'chiedi su questa mail: cosa vogliono?',
        'fai una domanda su questo thread',
        'fai una domanda su questa mail',
      ],
      en: [
        'ask about this thread: is the bug real?',
        'ask about this mail: what do they want?',
        'ask about this thread',
        'ask about this mail',
      ],
      es: ['pregunta sobre este hilo'],
      fr: ['pose une question sur ce fil'],
      de: ['stell eine Frage zu diesem Thread'],
    },
    pre: ({ args: { about }, said }) =>
      about === undefined
        ? { reason: NOTHING_OPEN }
        : otherKindOf({ about, said, ending: 'nothing was asked' }),
    isSaid: ({ args: { question = '' }, said }) =>
      question.trim() === '' || areWordsSaid({ text: question, said }),
    describe: ({ args: { question = '', about } }) => {
      const place = about === undefined ? 'what is open' : `this ${nounOf({ about })}`;
      return question.trim() === '' ? `Open Ask for ${place}` : `Ask about ${place}`;
    },
    quote: ({ args: { question = '' } }) => (question.trim() === '' ? null : question.trim()),
    run: async ({ args: { question = '', about }, env }) => {
      if (about === undefined) {
        return { isOk: false, reason: NOTHING_OPEN };
      }
      const ask = openAsks.of({ key: about });
      if (ask === null) {
        return { isOk: false, reason: awayReasonOf({ about, state: env.getState() }) };
      }
      const asked = question.trim();
      const refusal = await ask.press({ question: asked === '' ? null : asked });
      return refusal === null
        ? { isOk: true, touched: [] }
        : { isOk: false, reason: refusal.reason };
    },
  },
});
