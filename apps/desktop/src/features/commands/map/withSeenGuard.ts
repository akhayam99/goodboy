import type { AppStore } from '../../../store/store';
import type { ResolvedArgs } from '../resolvedArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import { SEEN_CHANGED } from './seenChanged';
import { seenTextOf } from './seenTextOf';

type SeenParams = {
  readonly args: ResolvedArgs;
  readonly state: AppStore;
};

type Params = {
  readonly command: AnyVoiceCommand;
  readonly seenOf: (params: SeenParams) => string | null;
  readonly changed: string;
};

const SEEN_KEY = 'seenState';

export const withSeenGuard = ({ command, seenOf, changed }: Params): AnyVoiceCommand => ({
  ...command,
  seen: ({ args, state }): ResolvedArgs => {
    const seen = seenOf({ args, state });
    return seen === null ? {} : { [SEEN_KEY]: seen };
  },
  run: async ({ args, env, seen, key }) => {
    const seenState = seenTextOf({ seen, name: SEEN_KEY });
    if (seenState === null) {
      return { isOk: false, reason: SEEN_CHANGED };
    }
    if (seenOf({ args, state: env.getState() }) !== seenState) {
      return { isOk: false, reason: changed };
    }
    return command.run({
      args,
      env,
      ...(seen === undefined ? {} : { seen }),
      ...(key === undefined ? {} : { key }),
    });
  },
});
