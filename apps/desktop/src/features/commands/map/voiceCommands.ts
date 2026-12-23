import type { AnyVoiceCommand } from '../voiceCommand';
import { VOICE_CANCEL } from './voiceCancel';
import { VOICE_CLEAR } from './voiceClear';
import { VOICE_CONFIRM } from './voiceConfirm';
import { VOICE_NEW_TOPIC } from './voiceNewTopic';
import { VOICE_PICK } from './voicePick';
import { VOICE_RETRY } from './voiceRetry';
import { VOICE_UNDO_LAST } from './voiceUndoLast';

export const VOICE_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  VOICE_CONFIRM,
  VOICE_CANCEL,
  VOICE_PICK,
  VOICE_UNDO_LAST,
  VOICE_RETRY,
  VOICE_NEW_TOPIC,
  VOICE_CLEAR,
];
