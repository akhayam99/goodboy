import type { AnyVoiceCommand } from '../voiceCommand';
import { HOME_ANSWER } from './homeAnswer';
import { HOME_NEXT } from './homeNext';
import { HOME_PREVIOUS } from './homePrevious';
import { HOME_READ } from './homeRead';
import { isOffered } from '../../../shared/platform/isOffered';

export const HOME_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  HOME_NEXT,
  HOME_PREVIOUS,
  ...(isOffered({ thing: 'replyVoice' }) ? [HOME_READ] : []),
  HOME_ANSWER,
];
