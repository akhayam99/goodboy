import type { TerminalTabId } from '../../../shared/types/terminal';
import { settleTerminalOutput } from '../../terminal/settleTerminalOutput';
import { invokeTerminalWrite } from '../../terminal/terminal';
import { stringToBase64 } from '../../terminal/terminalDriver';
import type { ResolvedArgs } from '../resolvedArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { freshTerminalFactOf } from './freshTerminalFactOf';
import { refreshWorkspaceTerminals } from './refreshWorkspaceTerminals';
import { seenTextOf } from './seenTextOf';
import { terminalInputTargetOf } from './terminalInputTargetOf';
import { TERMINAL_MOVED } from './terminalMoved';
import { terminalUnreadOf } from './terminalUnreadOf';

type Args = {
  readonly tab: TerminalTabId;
  readonly text: string;
};

type TextParams = {
  readonly text: string;
};

const MAX_CHARS = 200;
const CONTROL = /[\u0000-\u001f\u007f]/;

const answerFaultOf = ({ text }: TextParams): string | null => {
  const line = text.trim();
  if (line === '') {
    return 'Say the answer to type.';
  }
  if (CONTROL.test(line) || line.length > MAX_CHARS) {
    return 'An answer is one short line.';
  }
  return null;
};

export const TERMINAL_ANSWER: AnyVoiceCommand = commandFromStoreWrite<Args>({
  command: {
    id: 'terminal.answer',
    area: 'terminal',
    page: 'anywhere',
    args: {
      tab: { kind: 'terminalTab', isScreenDefault: true },
      text: { kind: 'text' },
    },
    effect: 'write',
    risk: 'confirm',
    undo: 'none',
    verb: 'Type',
    phrases: {
      it: ['rispondi staging al terminale', 'scrivi la risposta nel terminale'],
      en: ['answer staging in the terminal', 'type the answer in the terminal'],
    },
    prepare: refreshWorkspaceTerminals,
    pre: ({ args, state }) => {
      const fault = answerFaultOf({ text: args.text });
      if (fault !== null) {
        return { reason: fault };
      }
      const target = terminalInputTargetOf({ state, tabId: args.tab });
      if (!target.isReady) {
        return { reason: target.reason };
      }
      if (target.wait.state === 'atPrompt') {
        return {
          reason: `No program waits for an answer in the terminal tab ${target.label}. To run a command, say run.`,
        };
      }
      return target.wait.state === 'unknown'
        ? { reason: terminalUnreadOf({ label: target.label }) }
        : null;
    },
    seen: ({ args, state }): ResolvedArgs => {
      const target = terminalInputTargetOf({ state, tabId: args.tab });
      return target.isReady
        ? { tab: target.tab.id, shell: target.wait.state, question: target.wait.question ?? '' }
        : {};
    },
    quote: ({ args, state }) => {
      const target = terminalInputTargetOf({ state, tabId: args.tab });
      return target.isReady ? target.wait.question : null;
    },
    describe: ({ args, state }) => {
      const target = terminalInputTargetOf({ state, tabId: args.tab });
      if (!target.isReady) {
        return 'Type an answer in the terminal';
      }
      const asked = target.wait.question === null ? '' : `, which asks "${target.wait.question}"`;
      return `Type "${args.text.trim()}" and Enter in the terminal tab ${target.label}${asked}. It can't be undone.`;
    },
    run: async ({ args, env, seen }) => {
      const fault = answerFaultOf({ text: args.text });
      if (fault !== null) {
        return { isOk: false, reason: fault };
      }
      const fact = await freshTerminalFactOf({ terminalId: args.tab });
      const target = terminalInputTargetOf({ state: env.getState(), tabId: args.tab, fact });
      if (!target.isReady) {
        return { isOk: false, reason: target.reason };
      }
      if (
        seenTextOf({ seen, name: 'tab' }) !== target.tab.id ||
        seenTextOf({ seen, name: 'shell' }) !== target.wait.state ||
        seenTextOf({ seen, name: 'question' }) !== (target.wait.question ?? '')
      ) {
        return { isOk: false, reason: TERMINAL_MOVED };
      }
      await invokeTerminalWrite(target.tab.id, stringToBase64({ value: `${args.text.trim()}\r` }));
      await settleTerminalOutput({ terminalId: target.tab.id, fromOffset: fact?.offset ?? null });
      return { isOk: true, touched: [{ kind: 'terminalTab', id: target.tab.id }] };
    },
  },
});
