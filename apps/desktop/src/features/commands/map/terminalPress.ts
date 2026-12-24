import type { TerminalTabId } from '../../../shared/types/terminal';
import { areKeysSaid } from '../../terminal/areKeysSaid';
import { isTabOnScreen } from '../../terminal/isTabOnScreen';
import { settleTerminalOutput } from '../../terminal/settleTerminalOutput';
import { invokeTerminalWrite } from '../../terminal/terminal';
import { stringToBase64 } from '../../terminal/terminalDriver';
import { terminalKeysOf } from '../../terminal/terminalKeysOf';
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
  readonly keys: string;
};

export const TERMINAL_PRESS: AnyVoiceCommand = commandFromStoreWrite<Args>({
  command: {
    id: 'terminal.press',
    area: 'terminal',
    page: 'anywhere',
    args: {
      tab: { kind: 'terminalTab', isScreenDefault: true },
      keys: { kind: 'text' },
    },
    effect: 'write',
    risk: 'act',
    undo: 'none',
    verb: 'Press',
    phrases: {
      it: ['premi invio nel terminale', 'premi y nel terminale'],
      en: ['press enter in the terminal', 'press y in the terminal'],
    },
    prepare: refreshWorkspaceTerminals,
    pre: ({ args, state }) => {
      const keys = terminalKeysOf({ text: args.keys });
      if (!keys.isOk) {
        return { reason: keys.reason };
      }
      const target = terminalInputTargetOf({ state, tabId: args.tab });
      if (!target.isReady) {
        return { reason: target.reason };
      }
      if (target.wait.state === 'unknown' && !keys.isInterruptOnly) {
        return { reason: terminalUnreadOf({ label: target.label }) };
      }
      return target.wait.state === 'atPrompt'
        ? {
            reason: `Nothing waits for a key in the terminal tab ${target.label}: its shell is at the prompt.`,
          }
        : null;
    },
    confirmNow: ({ args, state }) => {
      const keys = terminalKeysOf({ text: args.keys });
      const target = terminalInputTargetOf({ state, tabId: args.tab });
      if (!keys.isOk || !target.isReady) {
        return null;
      }
      if (keys.hasInterrupt) {
        return {
          text: `Press ${keys.label} in the terminal tab ${target.label} and stop what runs there`,
          verb: 'Press',
        };
      }
      if (target.wait.state !== 'waiting') {
        return {
          text: `Press ${keys.label} in the terminal tab ${target.label}. Nothing shows that a program waits for it.`,
          verb: 'Press',
        };
      }
      if (isTabOnScreen({ state, tabId: args.tab })) {
        return null;
      }
      const asked = target.wait.question === null ? '' : `, which asks "${target.wait.question}"`;
      return {
        text: `Press ${keys.label} in the terminal tab ${target.label}${asked}. That tab isn't on screen.`,
        verb: 'Press',
      };
    },
    isSaid: ({ args, state, said }) =>
      areKeysSaid({ keys: args.keys, said }) && isTabOnScreen({ state, tabId: args.tab }),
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
      const keys = terminalKeysOf({ text: args.keys });
      const target = terminalInputTargetOf({ state, tabId: args.tab });
      if (!keys.isOk || !target.isReady) {
        return 'Press a key in the terminal';
      }
      const asked = target.wait.question === null ? '' : `, which asks "${target.wait.question}"`;
      return `Press ${keys.label} in the terminal tab ${target.label}${asked}`;
    },
    run: async ({ args, env, seen }) => {
      const keys = terminalKeysOf({ text: args.keys });
      if (!keys.isOk) {
        return { isOk: false, reason: keys.reason };
      }
      const fact = await freshTerminalFactOf({ terminalId: args.tab });
      const target = terminalInputTargetOf({ state: env.getState(), tabId: args.tab, fact });
      if (!target.isReady) {
        return { isOk: false, reason: target.reason };
      }
      if (target.wait.state === 'unknown' && !keys.isInterruptOnly) {
        return { isOk: false, reason: terminalUnreadOf({ label: target.label }) };
      }
      if (
        seenTextOf({ seen, name: 'tab' }) !== target.tab.id ||
        seenTextOf({ seen, name: 'shell' }) !== target.wait.state ||
        seenTextOf({ seen, name: 'question' }) !== (target.wait.question ?? '')
      ) {
        return { isOk: false, reason: TERMINAL_MOVED };
      }
      await invokeTerminalWrite(target.tab.id, stringToBase64({ value: keys.bytes }));
      await settleTerminalOutput({ terminalId: target.tab.id, fromOffset: fact?.offset ?? null });
      return { isOk: true, touched: [{ kind: 'terminalTab', id: target.tab.id }] };
    },
  },
});
