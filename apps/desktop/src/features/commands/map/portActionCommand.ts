import { PORT_KIND } from '../../actions/kinds/port';
import { portTargetFromStore } from '../../monitoring/portTargetFromStore';
import type { CommandEffect } from '../commandEffect';
import type { CommandPhrases } from '../commandPhrases';
import type { CommandRisk } from '../commandRisk';
import type { CommandUndo } from '../commandUndo';
import type { ResolvedArgs } from '../resolvedArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromAction } from '../wrap/commandFromAction';
import { portLabelOf } from './portLabelOf';

export type PortArg = {
  readonly port: number;
};

type InverseParams = {
  readonly args: PortArg;
};

type Params = {
  readonly actionId: string;
  readonly verb: string;
  readonly effect: CommandEffect;
  readonly risk?: CommandRisk;
  readonly undo: CommandUndo;
  readonly phrases: CommandPhrases;
  readonly restoredText?: string;
  readonly unchanged?: string;
  readonly inverseArgs?: (params: InverseParams) => ResolvedArgs | null;
};

export const portActionCommand = ({
  actionId,
  verb,
  effect,
  risk,
  undo,
  phrases,
  restoredText,
  unchanged,
  inverseArgs,
}: Params): AnyVoiceCommand =>
  commandFromAction<PortArg>({
    actions: PORT_KIND.actions,
    actionId,
    area: 'ports',
    page: 'anywhere',
    args: { port: { kind: 'port' } },
    effect,
    ...(risk === undefined ? {} : { risk }),
    undo,
    phrases,
    target: ({ args, state }) => portTargetFromStore({ state, port: args.port }),
    describe: ({ args, state }) => `${verb} ${portLabelOf({ state, port: args.port })}`,
    touched: () => [],
    ...(restoredText === undefined ? {} : { restoredText }),
    ...(unchanged === undefined ? {} : { unchanged }),
    ...(inverseArgs === undefined ? {} : { inverseArgs }),
  });
