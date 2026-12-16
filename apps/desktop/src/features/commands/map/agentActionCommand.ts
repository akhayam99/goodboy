import type { ObjectTarget } from '../../actions/types';
import { AGENT_KIND } from '../../actions/kinds/agent';
import type { CommandEffect } from '../commandEffect';
import type { CommandPhrases } from '../commandPhrases';
import type { CommandRisk } from '../commandRisk';
import type { CommandUndo } from '../commandUndo';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromAction } from '../wrap/commandFromAction';
import { agentLabelOf } from './agentLabelOf';
import type { AgentArg } from './agentArg';
import { agentSessionOf } from './agentSessionOf';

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
};

export const agentActionCommand = ({
  actionId,
  verb,
  effect,
  risk,
  undo,
  phrases,
  hasInverse,
  restoredText,
  keptNoun,
}: Params): AnyVoiceCommand =>
  commandFromAction<AgentArg>({
    actions: AGENT_KIND.actions,
    actionId,
    area: 'agents',
    page: 'anywhere',
    args: { agent: { kind: 'agent' } },
    effect,
    ...(risk === undefined ? {} : { risk }),
    undo,
    phrases,
    target: ({ args, state }): ObjectTarget | null => {
      const sessionId = agentSessionOf({ state, agentId: args.agent });
      return sessionId === null ? null : { kind: 'agent', sessionId, agentId: args.agent };
    },
    describe: ({ args, state }) => `${verb} ${agentLabelOf({ state, agentId: args.agent })}`,
    touched: ({ args }) => [{ kind: 'agent', id: args.agent }],
    ...(restoredText === undefined ? {} : { restoredText }),
    ...(keptNoun === undefined ? {} : { keptNoun }),
    ...(hasInverse === true ? { inverseArgs: ({ args }) => ({ agent: args.agent }) } : {}),
  });
