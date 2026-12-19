import { showBrowser } from '../../browser/showBrowser';
import { showBrowserTab } from '../../browser/showBrowserTab';
import { stepTab } from '../../browser/stepTab';
import type { CommandPhrases } from '../commandPhrases';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { BROWSER_ARGS, type BrowserArg } from './browserArg';
import { browserShownOf } from './browserShownOf';
import { sessionLabelOf } from './sessionLabelOf';

type Params = {
  readonly id: string;
  readonly step: 1 | -1;
  readonly phrases: CommandPhrases;
};

const NO_OTHER = 'There is no other browser tab.';

export const browserStepCommand = ({ id, step, phrases }: Params): AnyVoiceCommand =>
  commandFromStoreWrite<BrowserArg>({
    command: {
      id,
      area: 'look',
      page: 'anywhere',
      args: BROWSER_ARGS,
      effect: 'navigate',
      risk: 'read',
      undo: 'none',
      phrases,
      pre: ({ args, state }) => {
        const found = browserShownOf({ state, sessionId: args.session });
        return found.tabs.length + found.pins.length < 2 ? { reason: NO_OTHER } : null;
      },
      describe: ({ args, state }) =>
        `Show the ${step === 1 ? 'next' : 'previous'} browser tab of ${sessionLabelOf({ state, sessionId: args.session })}`,
      run: async ({ args, env }) => {
        const state = env.getState();
        const found = browserShownOf({ state, sessionId: args.session });
        const target = stepTab({
          pins: found.pins,
          tabs: found.tabs,
          currentId: found.shown === null ? null : found.shown.tab.id,
          step,
        });
        if (target === null || target.id === found.shown?.tab.id) {
          return { isOk: false, reason: NO_OTHER };
        }
        if (found.tabs.some((candidate) => candidate.id === target.id)) {
          showBrowserTab({ sessionId: args.session, tabId: target.id, canVisit: false });
          return { isOk: true, touched: [{ kind: 'session', id: args.session }] };
        }
        showBrowser({ sessionId: args.session });
        state.showBrowserPin({ sessionId: args.session, tabId: target.id });
        return { isOk: true, touched: [{ kind: 'session', id: args.session }] };
      },
    },
  });
