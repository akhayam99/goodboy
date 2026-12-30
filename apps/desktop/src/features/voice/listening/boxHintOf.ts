import { shortcutKeysOf } from '../../../shared/keyboard/shortcutKeysOf';
import { isOffered } from '../../../shared/platform/isOffered';
import { ASSISTANT_NAME } from '../ASSISTANT_NAME';

export const boxHintOf = (): string => {
  const hint = `Tell or ask ${ASSISTANT_NAME}.`;
  if (!isOffered({ thing: 'talking' })) {
    return hint;
  }
  return isOffered({ thing: 'fnKey' })
    ? `${hint} Hold fn to talk.`
    : `${hint} Tap ${shortcutKeysOf({ id: 'voice.talk' }).join(' ')} to talk.`;
};
