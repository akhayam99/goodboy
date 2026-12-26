import type { SessionId } from '@goodboy/types';
import { browserFailureText } from '../../browser/browserFailureText';
import type { CommandPhrases } from '../commandPhrases';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { browserLiveTabOf } from './browserLiveTabOf';
import { sessionLabelOf } from './sessionLabelOf';

type HistoryArgs = {
  readonly session?: SessionId;
};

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
const NOT_LOADED = "That page isn't loaded. Open the browser first.";

export const browserHistoryCommand = ({ id, verb, step, phrases }: Params): AnyVoiceCommand =>
  commandFromStoreWrite<HistoryArgs>({
    command: {
      id,
      area: 'look',
      page: 'anywhere',
      args: { session: { kind: 'session', isOptional: true, isScreenDefault: true } },
      effect: 'navigate',
      risk: 'read',
      undo: 'none',
      phrases,
      pre: ({ args, state }) =>
        browserLiveTabOf({ state, session: args.session }) === null ? { reason: NO_TAB } : null,
      describe: ({ args, state }) =>
        args.session === undefined
          ? `${verb} the browser`
          : `${verb} the browser of ${sessionLabelOf({ state, sessionId: args.session })}`,
      run: async ({ args, env }) => {
        const target = browserLiveTabOf({ state: env.getState(), session: args.session });
        if (target === null) {
          return { isOk: false, reason: NO_TAB };
        }
        const { liveId } = target;
        if (liveId === null) {
          return { isOk: false, reason: NOT_LOADED };
        }
        try {
          await step({ tabId: liveId });
        } catch (failure) {
          return { isOk: false, reason: browserFailureText({ error: failure }) };
        }
        return {
          isOk: true,
          touched: args.session === undefined ? [] : [{ kind: 'session', id: args.session }],
        };
      },
    },
  });
