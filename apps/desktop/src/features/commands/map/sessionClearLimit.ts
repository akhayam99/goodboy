import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import type { ResolvedArgs } from '../resolvedArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import type { SessionArg } from './sessionArg';
import { sessionLabelOf } from './sessionLabelOf';
import { sessionLimitTextOf } from './sessionLimitTextOf';
import { SEEN_CHANGED } from './seenChanged';
import { seenTextOf } from './seenTextOf';

const GONE = "That session isn't available.";
const NO_LIMIT = 'This session has no limit.';

export const SESSION_CLEAR_LIMIT: AnyVoiceCommand = commandFromStoreWrite<SessionArg>({
  command: {
    id: 'session.clearLimit',
    area: 'sessions',
    page: 'anywhere',
    args: { session: { kind: 'session' } },
    effect: 'spend',
    risk: 'confirm',
    undo: 'none',
    verb: 'Remove',
    phrases: {
      it: ['togli il limite alla sessione', 'nessun limite per questa sessione'],
      en: ['remove the session limit', 'no limit for this session'],
    },
    pre: ({ args, state }) => {
      if (sessionById(state.sessions, args.session) === undefined) {
        return { reason: GONE };
      }
      return sessionLimitTextOf({ state, sessionId: args.session }) === 'none'
        ? { reason: NO_LIMIT }
        : null;
    },
    seen: ({ args, state }): ResolvedArgs => ({
      limit: sessionLimitTextOf({ state, sessionId: args.session }),
    }),
    describe: ({ args, state }) =>
      `Remove the $${sessionLimitTextOf({ state, sessionId: args.session })} limit of ${sessionLabelOf({ state, sessionId: args.session })}`,
    run: async ({ args, env, seen }) => {
      const state = env.getState();
      if (sessionById(state.sessions, args.session) === undefined) {
        return { isOk: false, reason: GONE };
      }
      const seenLimit = seenTextOf({ seen, name: 'limit' });
      if (seenLimit !== sessionLimitTextOf({ state, sessionId: args.session })) {
        return { isOk: false, reason: SEEN_CHANGED };
      }
      await state.clearSessionBudget(args.session);
      return { isOk: true, touched: [{ kind: 'session', id: args.session }] };
    },
  },
});
