import type { AnyVoiceCommand } from '../voiceCommand';
import { buildFastIndex } from './buildFastIndex';
import type { FastIndex } from './fastTypes';

type Params = {
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
};

const CACHE = new WeakMap<ReadonlyArray<AnyVoiceCommand>, FastIndex>();

export const fastIndexOf = ({ commands }: Params): FastIndex => {
  const cached = CACHE.get(commands);
  if (cached !== undefined) {
    return cached;
  }
  const built = buildFastIndex({ commands });
  CACHE.set(commands, built);
  return built;
};
