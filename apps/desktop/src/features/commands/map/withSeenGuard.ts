import type { AppStore } from '../../../store/store';
import type { ResolvedArgs } from '../resolvedArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import { SEEN_CHANGED } from './seenChanged';
import { seenTextOf } from './seenTextOf';

type KeyParams = {
  readonly args: ResolvedArgs;
  readonly state: AppStore;
};

type Params = {
  readonly command: AnyVoiceCommand;
  readonly keyOf: (params: KeyParams) => string | null;
  readonly failed: string;
};

const SEEN_NAME = 'target';

const NO_SEEN: ResolvedArgs = {};

export const withSeenGuard = ({ command, keyOf, failed }: Params): AnyVoiceCommand => ({
  ...command,
  seen: ({ args, state }) => {
    const key = keyOf({ args, state });
    return key === null ? NO_SEEN : { [SEEN_NAME]: key };
  },
  run: async ({ args, env, seen, key }) => {
    const before = seenTextOf({ seen, name: SEEN_NAME });
    if (before === null || before !== keyOf({ args, state: env.getState() })) {
      return { isOk: false, reason: SEEN_CHANGED };
    }
    try {
      return await command.run({
        args,
        env,
        ...(seen === undefined ? {} : { seen }),
        ...(key === undefined ? {} : { key }),
      });
    } catch (error) {
      return { isOk: false, reason: error instanceof Error ? error.message : failed };
    }
  },
});
