import { SESSION_KIND } from '../../actions/kinds/session';
import type { CommandEffect } from '../commandEffect';
import type { CommandPhrases } from '../commandPhrases';
import type { CommandRisk } from '../commandRisk';
import type { CommandUndo } from '../commandUndo';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromAction } from '../wrap/commandFromAction';
import type { SessionArg } from './sessionArg';
import { sessionLabelOf } from './sessionLabelOf';

type Params = {
  readonly actionId: string;
  readonly verb: string;
  readonly effect: CommandEffect;
  readonly risk?: CommandRisk;
  readonly undo: CommandUndo;
  readonly phrases: CommandPhrases;
  readonly hasInverse?: boolean;
  readonly restoredText?: string;
  readonly keptNoun?: string;
  readonly unchanged?: string;
};

export const sessionActionCommand = ({
  actionId,
  verb,
  effect,
  risk,
  undo,
  phrases,
  hasInverse,
  restoredText,
  keptNoun,
  unchanged,
}: Params): AnyVoiceCommand =>
  commandFromAction<SessionArg>({
    actions: SESSION_KIND.actions,
    actionId,
    area: 'sessions',
    page: 'anywhere',
    args: { session: { kind: 'session' } },
    effect,
    ...(risk === undefined ? {} : { risk }),
    undo,
    phrases,
    target: ({ args }) => ({ kind: 'session', sessionId: args.session }),
    describe: ({ args, state }) => `${verb} ${sessionLabelOf({ state, sessionId: args.session })}`,
    touched: ({ args }) => [{ kind: 'session', id: args.session }],
    ...(restoredText === undefined ? {} : { restoredText }),
    ...(keptNoun === undefined ? {} : { keptNoun }),
    ...(hasInverse === true ? { inverseArgs: ({ args }) => ({ session: args.session }) } : {}),
    ...(unchanged === undefined ? {} : { unchanged }),
  });
