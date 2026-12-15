import type { AnyVoiceCommand } from '../voiceCommand';
import { VOICE_CANCEL } from './voiceCancel';
import { VOICE_CONFIRM } from './voiceConfirm';
import { VOICE_PICK } from './voicePick';
import { VOICE_REPEAT } from './voiceRepeat';
import { VOICE_UNDO_LAST } from './voiceUndoLast';

export const VOICE_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  VOICE_CONFIRM,
  VOICE_CANCEL,
  VOICE_PICK,
  VOICE_UNDO_LAST,
  VOICE_REPEAT,
];
