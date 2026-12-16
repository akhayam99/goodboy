import type { AnyVoiceCommand } from '../voiceCommand';
import { CONTEXT_SLOT_EDIT } from './contextSlotEdit';
import { CONTEXT_SLOT_VERSIONS } from './contextSlotVersions';
import { CONTEXT_SLOT_VISIBILITY } from './contextSlotVisibility';

export const CONTEXT_SLOT_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  CONTEXT_SLOT_EDIT,
  CONTEXT_SLOT_VERSIONS,
  CONTEXT_SLOT_VISIBILITY,
];
