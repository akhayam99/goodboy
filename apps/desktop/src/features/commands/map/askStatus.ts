import { thingRefOf } from '../answers/thingRefOf';
import { thingLabelOf } from '../answers/thingLabelOf';
import { thingStatusAnswerOf } from '../answers/thingStatusAnswerOf';
import { answerOf } from '../answers/answerOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { askCommand } from './askCommand';

type Args = {
  readonly thing: string;
  readonly gloss?: string;
};

export const ASK_STATUS: AnyVoiceCommand = askCommand<Args>({
  id: 'ask.status',
  args: { thing: { kind: 'thing' }, gloss: { kind: 'text', isOptional: true } },
  phrases: {
    it: ['a che punto è la card degli appuntamenti'],
    en: ['what is the status of the webhook retry'],
  },
  describe: ({ args, state }) => `Status of ${thingLabelOf({ state, value: args.thing })}`,
  answer: ({ args, state, now }) => {
    const ref = thingRefOf({ value: args.thing });
    return ref === null
      ? answerOf({ headline: 'That is no longer here', now })
      : thingStatusAnswerOf({ state, ref, now });
  },
});
