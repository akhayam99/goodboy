import type { AgentId } from '@goodboy/types';
import { MESSAGE_KIND } from '../../actions/kinds/message';
import type { MessageActionTarget } from '../../actions/types';
import { lastReplyOf } from '../../session/lastReplyOf';
import type { AppStore } from '../../../store/store';
import type { CommandPhrases } from '../commandPhrases';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromAction } from '../wrap/commandFromAction';
import { agentLabelOf } from './agentLabelOf';
import { agentSessionOf } from './agentSessionOf';

type AgentArgs = {
  readonly agent: AgentId;
};

type TargetParams = {
  readonly state: AppStore;
  readonly agentId: AgentId;
};

type Params = {
  readonly actionId: 'message.openAgent' | 'message.quote';
  readonly verb: string;
  readonly effect: 'navigate' | 'write';
  readonly phrases: CommandPhrases;
};

const targetOf = ({ state, agentId }: TargetParams): MessageActionTarget | null => {
  const sessionId = agentSessionOf({ state, agentId });
  if (sessionId === null) {
    return null;
  }
  return {
    kind: 'message',
    text: lastReplyOf({ events: state.transcripts[agentId] ?? [] }) ?? '',
    sessionId,
    agentId,
  };
};

const messageCommand = ({ actionId, verb, effect, phrases }: Params): AnyVoiceCommand =>
  commandFromAction<AgentArgs>({
    actions: MESSAGE_KIND.actions,
    actionId,
    area: 'agents',
    page: 'anywhere',
    args: { agent: { kind: 'agent' } },
    effect,
    undo: 'none',
    phrases,
    target: ({ args, state }) => targetOf({ state, agentId: args.agent }),
    describe: ({ args, state }) => `${verb} ${agentLabelOf({ state, agentId: args.agent })}`,
    touched: ({ args }) => [{ kind: 'agent', id: args.agent }],
  });

export const MESSAGE_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  messageCommand({
    actionId: 'message.openAgent',
    verb: 'Open',
    effect: 'navigate',
    phrases: {
      it: ["apri l'implementer", 'vai dal reviewer'],
      en: ['open the implementer', 'go to the reviewer'],
    },
  }),
  messageCommand({
    actionId: 'message.quote',
    verb: 'Quote the last reply of',
    effect: 'write',
    phrases: {
      it: ["cita l'ultima risposta del reviewer"],
      en: ["quote the reviewer's last reply"],
    },
  }),
];
