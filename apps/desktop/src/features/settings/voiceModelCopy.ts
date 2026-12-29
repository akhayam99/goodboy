import { isOffered } from '../../shared/platform/isOffered';
import { NAMES } from '../../shared/utils/names';

export const VOICE_MODEL_COPY = isOffered({ thing: 'talking' })
  ? {
      label: `${NAMES.assistant}, when you speak`,
      help: `The model that answers when you speak to ${NAMES.assistant}.`,
    }
  : {
      label: NAMES.assistant,
      help: `The model that answers when you write to ${NAMES.assistant}.`,
    };
