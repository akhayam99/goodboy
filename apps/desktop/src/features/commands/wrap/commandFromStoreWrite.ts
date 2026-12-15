import { eraseCommand } from '../eraseCommand';
import type { AnyVoiceCommand, VoiceCommand } from '../voiceCommand';

type Params<A> = {
  readonly command: Omit<VoiceCommand<A>, 'source'>;
};

export const commandFromStoreWrite = <A>({ command }: Params<A>): AnyVoiceCommand =>
  eraseCommand<A>({ command: { ...command, source: { kind: 'store' } } });
