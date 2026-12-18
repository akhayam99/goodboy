import { browserFailureText } from '../../browser/browserFailureText';
import type { CommandPhrases } from '../commandPhrases';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { BROWSER_ARGS, type BrowserArg } from './browserArg';
import { browserShownOf } from './browserShownOf';
import { sessionLabelOf } from './sessionLabelOf';

type TabParams = {
  readonly tabId: string;
};

type Params = {
  readonly id: string;
  readonly verb: string;
  readonly step: (params: TabParams) => Promise<null>;
  readonly phrases: CommandPhrases;
};

const NO_TAB = 'No browser tab is open.';
const NOT_LOADED = 'That page is not loaded. Open the browser first.';

export const browserHistoryCommand = ({ id, verb, step, phrases }: Params): AnyVoiceCommand =>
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
      pre: ({ args, state }) =>
        browserShownOf({ state, sessionId: args.session }).shown === null
          ? { reason: NO_TAB }
          : null,
      describe: ({ args, state }) =>
        `${verb} the browser of ${sessionLabelOf({ state, sessionId: args.session })}`,
      run: async ({ args, env }) => {
        const state = env.getState();
        const { shown } = browserShownOf({ state, sessionId: args.session });
        if (shown === null) {
          return { isOk: false, reason: NO_TAB };
        }
        const liveId = state.browserLiveTabs[args.session]?.[shown.tab.id];
        if (liveId === undefined) {
          return { isOk: false, reason: NOT_LOADED };
        }
        try {
          await step({ tabId: liveId });
        } catch (failure) {
          return { isOk: false, reason: browserFailureText({ error: failure }) };
        }
        return { isOk: true, touched: [{ kind: 'session', id: args.session }] };
      },
    },
  });
