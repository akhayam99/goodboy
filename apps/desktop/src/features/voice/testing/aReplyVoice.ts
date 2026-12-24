import { modelStatusOf } from '../../../shared/speechModel/testing/modelStatusOf';
import type { ModelStatus } from '../../../shared/speechModel/transcribeTypes';
import type { ReplyVoice } from '../reply/replyTypes';

const VOICE_BYTES = {
  it: 688_947_814,
  en: 225_518_368,
  de: 696_811_546,
  fr: 690_000_000,
} as const;

type Params = Partial<ModelStatus> & {
  readonly language: keyof typeof VOICE_BYTES;
};

export const aReplyVoice = ({ language, ...model }: Params): ReplyVoice => ({
  language,
  voice: language,
  model: modelStatusOf({
    model: language,
    sizeBytes: VOICE_BYTES[language],
    ...model,
  }),
});
