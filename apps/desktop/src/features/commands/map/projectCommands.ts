import type { AnyVoiceCommand } from '../voiceCommand';
import { PROJECT_DESCRIBE } from './projectDescribe';
import { PROJECT_NEW_BRANCH } from './projectNewBranch';
import { PROJECT_UPDATE_MAIN } from './projectUpdateMain';

export const PROJECT_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  PROJECT_UPDATE_MAIN,
  PROJECT_DESCRIBE,
  PROJECT_NEW_BRANCH,
];
