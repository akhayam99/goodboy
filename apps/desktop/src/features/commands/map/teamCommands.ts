import type { AnyVoiceCommand } from '../voiceCommand';
import { LIST_ASK } from './listAsk';
import { LIST_LOOK } from './listLook';
import { TEAM_DRAFT_REPLY } from './teamDraftReply';

export const TEAM_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  TEAM_DRAFT_REPLY,
  LIST_ASK,
  LIST_LOOK,
];
