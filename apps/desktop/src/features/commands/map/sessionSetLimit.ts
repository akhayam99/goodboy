import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import type { ResolvedArgs } from '../resolvedArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import type { SessionArg } from './sessionArg';
import { sessionLabelOf } from './sessionLabelOf';
import { sessionLimitTextOf } from './sessionLimitTextOf';
import { SEEN_CHANGED } from './seenChanged';
import { seenTextOf } from './seenTextOf';

type LimitArgs = SessionArg & {
  readonly amount: number;
};

const GONE = "That session isn't available.";

export const SESSION_SET_LIMIT: AnyVoiceCommand = commandFromStoreWrite<LimitArgs>({
  command: {
    id: 'session.setLimit',
    area: 'sessions',
    page: 'anywhere',
    args: { session: { kind: 'session' }, amount: { kind: 'money' } },
    effect: 'spend',
    risk: 'confirm',
    undo: 'none',
    verb: 'Set',
    phrases: {
      it: [
        'metti un limite di dieci dollari alla sessione',
        'limite della sessione a venti dollari',
      ],
      en: ['set the session limit to ten dollars', 'limit this session to twenty dollars'],
    },
    pre: ({ args, state }) => {
      if (sessionById(state.sessions, args.session) === undefined) {
        return { reason: GONE };
      }
      return Number.isFinite(args.amount) && args.amount > 0
        ? null
        : { reason: 'Say an amount more than zero.' };
    },
    seen: ({ args, state }): ResolvedArgs => ({
      limit: sessionLimitTextOf({ state, sessionId: args.session }),
    }),
    describe: ({ args, state }) =>
      `Set the limit of ${sessionLabelOf({ state, sessionId: args.session })} to $${args.amount.toFixed(2)}`,
    run: async ({ args, env, seen }) => {
      const state = env.getState();
      if (sessionById(state.sessions, args.session) === undefined) {
        return { isOk: false, reason: GONE };
      }
      const seenLimit = seenTextOf({ seen, name: 'limit' });
      if (seenLimit !== sessionLimitTextOf({ state, sessionId: args.session })) {
        return { isOk: false, reason: SEEN_CHANGED };
      }
      const onExceed = state.sessionBudgets[args.session]?.onExceed ?? 'pause';
      await state.setSessionBudget(args.session, args.amount, onExceed);
      return { isOk: true, touched: [{ kind: 'session', id: args.session }] };
    },
  },
});
