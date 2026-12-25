import { currentPlatform } from '../../../shared/platform';
import { shortcutKeysOf } from '../../../shared/keyboard/shortcutKeysOf';
import { ASSISTANT_NAME } from '../ASSISTANT_NAME';

export const boxHintOf = (): string =>
  currentPlatform() === 'darwin'
    ? `Tell or ask ${ASSISTANT_NAME}. Hold fn to talk.`
    : `Tell or ask ${ASSISTANT_NAME}. Tap ${shortcutKeysOf({ id: 'voice.talk' }).join(' ')} to talk.`;
