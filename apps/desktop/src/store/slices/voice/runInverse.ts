import type { ResolvedArgs } from '../../../features/commands/resolvedArgs';
import type { StepOutcome } from '../../../features/commands/stepOutcome';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import type { VoicePorts } from '../../../features/commands/voicePorts';
import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
  readonly inverse: AnyVoiceCommand;
  readonly args: ResolvedArgs;
  readonly ports: VoicePorts;
  readonly key: string;
};

export const runInverse = async ({
  get,
  inverse,
  args,
  ports,
  key,
}: Params): Promise<StepOutcome | null> => {
  const state = get();
  const prompt = inverse.confirmNow?.({ args, state }) ?? null;
  const shouldAsk = prompt !== null && prompt.canUndoUnasked !== true;
  if (inverse.pre({ args, state }) !== null || shouldAsk) {
    return null;
  }
  const seen = inverse.seen?.({ args, state }) ?? {};
  return inverse.run({ args, env: ports.env, seen, key });
};
