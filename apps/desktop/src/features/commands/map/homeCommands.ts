import type { AnyVoiceCommand } from '../voiceCommand';
import { HOME_ANSWER } from './homeAnswer';
import { HOME_NEXT } from './homeNext';
import { HOME_PREVIOUS } from './homePrevious';
import { HOME_READ } from './homeRead';

export const HOME_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  HOME_NEXT,
  HOME_PREVIOUS,
  HOME_READ,
  HOME_ANSWER,
];
