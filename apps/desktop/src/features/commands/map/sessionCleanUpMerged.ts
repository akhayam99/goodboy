import type { SessionId } from '@goodboy/types';
import { mergedMountsOf } from '../../actions/kinds/mergedMountsOf';
import type { AppStore } from '../../../store/store';
import type { ArgSchema } from '../argSchema';
import type { ResolvedArgs } from '../resolvedArgs';
import { typedArgsOf } from '../typedArgsOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import type { SessionArg } from './sessionArg';
import { SEEN_CHANGED } from './seenChanged';
import { seenNumberOf } from './seenNumberOf';
import { sessionActionCommand } from './sessionActionCommand';
import { sessionLabelOf } from './sessionLabelOf';

type CountParams = {
  readonly state: AppStore;
  readonly sessionId: SessionId;
};

const mergedCountOf = ({ state, sessionId }: CountParams): number =>
  mergedMountsOf({ state, sessionId }).length;

const SCHEMA: ArgSchema<SessionArg> = { session: { kind: 'session' } };

const NO_SESSION = 'That session is gone.';

const NO_SEEN: ResolvedArgs = {};

const BASE: AnyVoiceCommand = sessionActionCommand({
  actionId: 'session.cleanUpMerged',
  keptNoun: 'clean up',
  verb: 'Clean up the merged branches of',
  effect: 'delete',
  undo: 'none',
  unchanged: 'Nothing was cleaned up. The branches are still there.',
  phrases: {
    it: ['pulisci i branch mergiati', 'ripulisci le cartelle già mergiate'],
    en: ['clean up the merged branches', 'remove the folders of merged branches'],
    es: ['limpia las ramas fusionadas'],
    fr: ['nettoie les branches fusionnées'],
    de: ['räume die gemergten Branches auf'],
  },
});

export const SESSION_CLEAN_UP_MERGED: AnyVoiceCommand = {
  ...BASE,
  seen: ({ args, state }) => {
    const typed = typedArgsOf({ schema: SCHEMA, args });
    if (typed === null) {
      return NO_SEEN;
    }
    return { merged: mergedCountOf({ state, sessionId: typed.session }) };
  },
  describe: ({ args, state }) => {
    const typed = typedArgsOf({ schema: SCHEMA, args });
    if (typed === null) {
      return BASE.describe({ args, state });
    }
    const { session } = typed;
    const count = mergedCountOf({ state, sessionId: session });
    return `Clean up ${count} merged ${count === 1 ? 'branch' : 'branches'} of ${sessionLabelOf({ state, sessionId: session })}`;
  },
  run: async ({ args, env, seen: seenArgs, key }) => {
    const typed = typedArgsOf({ schema: SCHEMA, args });
    if (typed === null) {
      return { isOk: false, reason: NO_SESSION };
    }
    const { session } = typed;
    const seen = seenNumberOf({ seen: seenArgs, name: 'merged' });
    if (seen === null || seen !== mergedCountOf({ state: env.getState(), sessionId: session })) {
      return { isOk: false, reason: SEEN_CHANGED };
    }
    try {
      return await BASE.run({ args, env, seen: seenArgs, ...(key === undefined ? {} : { key }) });
    } catch (error) {
      return {
        isOk: false,
        reason: error instanceof Error ? error.message : 'The clean up did not finish.',
      };
    }
  },
};
