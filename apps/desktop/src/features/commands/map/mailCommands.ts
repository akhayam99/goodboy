import type { AnyVoiceCommand } from '../voiceCommand';
import { MAIL_DRAFT_REPLY } from './mailDraftReply';
import { MAIL_REFRESH } from './mailRefresh';

export const MAIL_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [MAIL_DRAFT_REPLY, MAIL_REFRESH];
