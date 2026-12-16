import { riskOf } from '../../../features/commands/riskOf';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';

type Params = {
  readonly command: AnyVoiceCommand;
};

export const isStepConfirmGated = ({ command }: Params): boolean =>
  riskOf({ command }) === 'confirm' || command.confirmNow !== undefined;
