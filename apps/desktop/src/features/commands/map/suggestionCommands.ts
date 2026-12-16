import { brandId, type SessionId } from '@goodboy/types';
import type { ShownMove } from '../../suggestions/shownMoves/shownMove';
import type { CommandEffect } from '../commandEffect';
import type { CommandPhrases } from '../commandPhrases';
import type { CommandRisk } from '../commandRisk';
import type { CommandUndo } from '../commandUndo';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { sessionLabelOf } from './sessionLabelOf';
import { shownMoveOf } from './shownMoveOf';
import { withSeenGuard } from './withSeenGuard';

type MoveArgs = {
  readonly session: SessionId;
  readonly move?: string;
};

type MoveParams = {
  readonly move: ShownMove;
};

type Params = {
  readonly id: string;
  readonly verb: string;
  readonly effect: CommandEffect;
  readonly risk: CommandRisk;
  readonly undo: CommandUndo;
  readonly phrases: CommandPhrases;
  readonly actOf: (params: MoveParams) => (() => void) | null;
  readonly unavailable: (params: MoveParams) => string;
};

const moveCommand = ({
  id,
  verb,
  effect,
  risk,
  undo,
  phrases,
  actOf,
  unavailable,
}: Params): AnyVoiceCommand =>
  withSeenGuard({
    command: commandFromStoreWrite<MoveArgs>({
      command: {
        id,
        area: 'sessions',
        page: 'anywhere',
        args: {
          session: { kind: 'session', isScreenDefault: true },
          move: { kind: 'text', isOptional: true },
        },
        effect,
        risk,
        undo,
        verb,
        phrases,
        pre: ({ args }) => {
          const move = shownMoveOf({ sessionId: args.session, spoken: args.move });
          if ('reason' in move) {
            return move;
          }
          return actOf({ move }) === null ? { reason: unavailable({ move }) } : null;
        },
        describe: ({ args, state }) => {
          const move = shownMoveOf({ sessionId: args.session, spoken: args.move });
          const label = sessionLabelOf({ state, sessionId: args.session });
          return 'reason' in move ? `${verb} the next step` : `${verb} in ${label}: ${move.title}`;
        },
        run: async ({ args }) => {
          const move = shownMoveOf({ sessionId: args.session, spoken: args.move });
          const act = 'reason' in move ? null : actOf({ move });
          if ('reason' in move || act === null) {
            return { isOk: false, reason: 'reason' in move ? move.reason : unavailable({ move }) };
          }
          act();
          return { isOk: true, touched: [{ kind: 'session', id: args.session }] };
        },
      },
    }),
    seenOf: ({ args }) => {
      const session = args['session'];
      const spoken = args['move'];
      if (typeof session !== 'string') {
        return null;
      }
      const move = shownMoveOf({
        sessionId: brandId<SessionId>({ value: session }),
        spoken: typeof spoken === 'string' ? spoken : undefined,
      });
      return 'reason' in move ? null : move.id;
    },
    changed: 'The next step changed since you asked. Say it again.',
  });

export const SUGGESTION_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  moveCommand({
    id: 'suggestion.run',
    verb: 'Run the next step',
    effect: 'spend',
    risk: 'confirm',
    undo: 'none',
    phrases: {
      it: ['fai la prossima mossa', 'sistema i check che falliscono', 'rilancia i check'],
      en: ['do the next step', 'fix the failing checks', 'rerun the checks'],
    },
    actOf: ({ move }) => move.run,
    unavailable: ({ move }) => move.blockedReason ?? 'This step has nothing to run.',
  }),
  moveCommand({
    id: 'suggestion.notNow',
    verb: 'Put aside',
    effect: 'write',
    risk: 'reversible',
    undo: 'toast',
    phrases: {
      it: ['non ora', 'metti da parte questa mossa'],
      en: ['not now', 'put this step aside'],
    },
    actOf: ({ move }) => move.notNow,
    unavailable: () => 'This step cannot be put aside.',
  }),
  moveCommand({
    id: 'suggestion.talkWithAuto',
    verb: 'Discuss with the Lead',
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ['discutine col Lead', 'parliamone col Lead'],
      en: ['discuss it with the Lead', 'talk this step through with the Lead'],
    },
    actOf: ({ move }) => move.discuss,
    unavailable: () => 'The Lead cannot take this step.',
  }),
];
