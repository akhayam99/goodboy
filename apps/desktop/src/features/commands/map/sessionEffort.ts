import { EFFORT_LEVELS, isEffortLevel, type EffortLevel } from '@goodboy/types';
import { sessionById } from '../../../store/slices/sessions/sessionIndex';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import type { SessionArg } from './sessionArg';
import { sessionLabelOf } from './sessionLabelOf';

type EffortArgs = SessionArg & {
  readonly level: string;
};

const DEFAULT_LEVEL = 'default';

const LEVELS: ReadonlyArray<string> = [...EFFORT_LEVELS, DEFAULT_LEVEL];

const GONE = "That session isn't available.";

type LevelParams = {
  readonly level: string;
};

const spokenEffortOf = ({ level }: LevelParams): EffortLevel | null =>
  isEffortLevel(level) ? level : null;

export const SESSION_EFFORT: AnyVoiceCommand = commandFromStoreWrite<EffortArgs>({
  command: {
    id: 'session.effort',
    area: 'sessions',
    page: 'anywhere',
    args: {
      session: { kind: 'session', isScreenDefault: true },
      level: { kind: 'choice', choices: LEVELS },
    },
    effect: 'write',
    risk: 'reversible',
    undo: { inverse: 'session.effort' },
    restoredText: 'Effort restored',
    phrases: {
      it: ['pensa di più', 'usa uno sforzo alto', 'pensa di meno, vai veloce'],
      en: ['think harder', 'use high effort', 'think less and go faster'],
    },
    pre: ({ args, state }) => {
      if (sessionById(state.sessions, args.session) === undefined) {
        return { reason: GONE };
      }
      return LEVELS.includes(args.level) ? null : { reason: "That effort level isn't offered." };
    },
    describe: ({ args, state }) => {
      const label = sessionLabelOf({ state, sessionId: args.session });
      return args.level === DEFAULT_LEVEL
        ? `Use the default effort in ${label}`
        : `Use ${args.level} effort in ${label}`;
    },
    run: async ({ args, env }) => {
      const state = env.getState();
      const session = sessionById(state.sessions, args.session);
      if (session === undefined) {
        return { isOk: false, reason: GONE };
      }
      const previous = session.effort ?? DEFAULT_LEVEL;
      try {
        await state.setSessionConfig(args.session, {
          effort: spokenEffortOf({ level: args.level }),
        });
      } catch {
        return { isOk: false, reason: "Couldn't change the effort." };
      }
      return {
        isOk: true,
        touched: [{ kind: 'session', id: args.session }],
        inverse: { args: { session: args.session, level: previous } },
      };
    },
  },
});
