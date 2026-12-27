import type { AskedAbout } from '../../../../features/commands/ownWords/askedAbout';
import type { ResolvedArgs } from '../../../../features/commands/resolvedArgs';
import type { AnyVoiceCommand } from '../../../../features/commands/voiceCommand';

type Params = {
  readonly command: AnyVoiceCommand;
  readonly args: ResolvedArgs;
  readonly workspaceId: string | null;
};

export const messageAboutOf = ({ command, args, workspaceId }: Params): AskedAbout | null => {
  const name = Object.entries(command.args).find(([, spec]) => spec.ownWords !== undefined)?.[0];
  const words = name === undefined ? undefined : args[name];
  return typeof words === 'string'
    ? { words, isMessage: true, workspaceId, askedAt: Date.now() }
    : null;
};
