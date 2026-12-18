import type { AnyVoiceCommand } from '../voiceCommand';
import { WATCH_CREATE } from './watchCreate';
import { WATCH_STOP } from './watchStop';

export const WATCH_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [WATCH_CREATE, WATCH_STOP];
