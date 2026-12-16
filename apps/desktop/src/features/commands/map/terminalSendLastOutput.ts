import type { SessionId } from '@goodboy/types';
import { readTerminalTail } from '../../../shared/components/GenericTerminalPanel/terminalText';
import { outputHandoffOf } from '../../../shared/utils/outputHandoff';
import { selectProjectById } from '../../../store/slices/projects/selectProjectById';
import type { ResolvedArgs } from '../resolvedArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { SEEN_CHANGED } from './seenChanged';
import { seenTextOf } from './seenTextOf';
import { sessionLabelOf } from './sessionLabelOf';
import { terminalHandoffOf } from './terminalHandoffOf';

type SessionArgs = {
  readonly session: SessionId;
};

const NO_OUTPUT = 'This terminal has no output to send yet.';

export const TERMINAL_SEND_LAST_OUTPUT: AnyVoiceCommand = commandFromStoreWrite<SessionArgs>({
  command: {
    id: 'terminalTab.sendLastOutput',
    area: 'terminal',
    page: 'anywhere',
    args: { session: { kind: 'session', isScreenDefault: true } },
    effect: 'send',
    risk: 'confirm',
    verb: 'Add output',
    undo: 'none',
    phrases: {
      it: ["manda all'agente l'ultimo output del terminale"],
      en: ['send the last terminal output to the agent'],
      es: ['manda al agente la última salida del terminal'],
      fr: ["envoie à l'agent la dernière sortie du terminal"],
      de: ['schick dem Agenten die letzte Terminalausgabe'],
    },
    pre: ({ args, state }) => {
      const handoff = terminalHandoffOf({ state, sessionId: args.session });
      return handoff.isReady ? null : { reason: handoff.reason };
    },
    seen: ({ args, state }): ResolvedArgs => {
      const handoff = terminalHandoffOf({ state, sessionId: args.session });
      return handoff.isReady ? { tab: handoff.tab.id, agent: handoff.agentId } : {};
    },
    confirmNow: ({ args, state }) => {
      const handoff = terminalHandoffOf({ state, sessionId: args.session });
      if (!handoff.isReady) {
        return null;
      }
      return {
        text: `Add the last output of terminal ${handoff.tab.title} to the next message for ${handoff.agentName} in ${sessionLabelOf({ state, sessionId: args.session })}`,
        verb: 'Add output',
      };
    },
    describe: ({ args, state }) =>
      `Send the last terminal output to the agent of ${sessionLabelOf({ state, sessionId: args.session })}`,
    run: async ({ args, env, seen }) => {
      const state = env.getState();
      const handoff = terminalHandoffOf({ state, sessionId: args.session });
      if (!handoff.isReady) {
        return { isOk: false, reason: handoff.reason };
      }
      if (
        seenTextOf({ seen, name: 'tab' }) !== handoff.tab.id ||
        seenTextOf({ seen, name: 'agent' }) !== handoff.agentId
      ) {
        return { isOk: false, reason: SEEN_CHANGED };
      }
      const output = readTerminalTail({ terminalId: handoff.tab.id }) ?? '';
      if (output.trim() === '') {
        return { isOk: false, reason: NO_OUTPUT };
      }
      const projectName =
        handoff.tab.projectId === undefined
          ? null
          : (selectProjectById(state, handoff.tab.projectId)?.name ?? null);
      state.queueOutputHandoff({
        agentId: handoff.agentId,
        handoff: outputHandoffOf({
          subject: `terminal ${handoff.tab.title}`,
          outcome: null,
          projectName,
          branch: null,
          output,
        }),
      });
      return { isOk: true, touched: [{ kind: 'agent', id: handoff.agentId }] };
    },
  },
});
