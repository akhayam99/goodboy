import type { SessionId } from '@goodboy/types';
import { vi } from 'vitest';
import type { ActionEnv } from '../../features/actions/types';
import type { AnyVoiceCommand } from '../../features/commands/voiceCommand';
import type { VoicePorts } from '../../features/commands/voicePorts';
import { commandFromStoreWrite } from '../../features/commands/wrap/commandFromStoreWrite';
import type { ResolvedValue } from '../../features/commands/resolvedArgs';
import type { StoryStore } from './spies';
import { resolveArgsDouble } from './resolveArgsDouble';
import { voiceWorkspaceOf } from '../../features/voice/voiceWorkspaceOf';
import { screenOf } from '../../features/commands/screenOf';

type KitParams = {
  readonly store: StoryStore;
  readonly names?: { readonly [spoken: string]: ResolvedValue };
  readonly extra?: ReadonlyArray<AnyVoiceCommand>;
};

type SessionArgs = {
  readonly sessionId: SessionId;
};

type FailParams = {
  readonly times: number;
};

type Hold = {
  readonly promise: Promise<void>;
  readonly release: () => void;
};

const armHold = (): Hold => {
  let release: () => void = () => undefined;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release };
};

const SESSION_ARG = { sessionId: { kind: 'session' } } as const;

export const voiceTestKit = ({ store, names = {}, extra = [] }: KitParams) => {
  const log: string[] = [];
  const state = { hold: armHold(), failures: 0 };
  const mark = commandFromStoreWrite<SessionArgs>({
    command: {
      id: 'test.mark',
      phrases: { it: ['prova'], en: ['test'] },
      area: 'test',
      page: 'anywhere',
      args: SESSION_ARG,
      effect: 'write',
      risk: 'act',
      undo: 'none',
      pre: () => null,
      describe: ({ args }) => `Mark ${args.sessionId}`,
      run: async ({ args }) => {
        log.push(`mark:${args.sessionId}`);
        return { isOk: true, touched: [{ kind: 'session', id: args.sessionId }] };
      },
    },
  });
  const navigate = commandFromStoreWrite<SessionArgs>({
    command: {
      id: 'test.navigate',
      phrases: { it: ['prova'], en: ['test'] },
      area: 'test',
      page: 'anywhere',
      args: SESSION_ARG,
      effect: 'navigate',
      risk: 'read',
      undo: 'none',
      pre: () => null,
      describe: ({ args }) => `Go to ${args.sessionId}`,
      run: async ({ args }) => {
        log.push(`navigate:${args.sessionId}`);
        store.setState({ currentSessionId: args.sessionId });
        return { isOk: true, touched: [] };
      },
    },
  });
  const flaky = commandFromStoreWrite<SessionArgs>({
    command: {
      id: 'test.flaky',
      phrases: { it: ['prova'], en: ['test'] },
      area: 'test',
      page: 'anywhere',
      args: SESSION_ARG,
      effect: 'write',
      risk: 'act',
      undo: 'none',
      pre: () => null,
      describe: ({ args }) => `Flake ${args.sessionId}`,
      run: async ({ args }) => {
        log.push(`flaky:${args.sessionId}`);
        if (state.failures > 0) {
          state.failures -= 1;
          return { isOk: false, reason: 'The host said no.' };
        }
        return { isOk: true, touched: [{ kind: 'session', id: args.sessionId }] };
      },
    },
  });
  const explode = commandFromStoreWrite<SessionArgs>({
    command: {
      id: 'test.explode',
      phrases: { it: ['prova'], en: ['test'] },
      area: 'test',
      page: 'anywhere',
      args: SESSION_ARG,
      effect: 'write',
      risk: 'act',
      undo: 'none',
      pre: () => null,
      describe: ({ args }) => `Explode ${args.sessionId}`,
      run: async ({ args }) => {
        log.push(`explode:${args.sessionId}`);
        throw new Error('network down');
      },
    },
  });
  const send = commandFromStoreWrite<SessionArgs>({
    command: {
      id: 'test.send',
      phrases: { it: ['prova'], en: ['test'] },
      area: 'test',
      page: 'anywhere',
      args: SESSION_ARG,
      effect: 'send',
      risk: 'read',
      undo: 'none',
      verb: 'Send',
      pre: () => null,
      describe: ({ args }) => `Send to ${args.sessionId}`,
      run: async ({ args }) => {
        log.push(`send:${args.sessionId}`);
        if (state.failures > 0) {
          state.failures -= 1;
          return { isOk: false, reason: 'The host said no.' };
        }
        return { isOk: true, touched: [{ kind: 'session', id: args.sessionId }] };
      },
    },
  });
  const hold = commandFromStoreWrite<SessionArgs>({
    command: {
      id: 'test.hold',
      phrases: { it: ['prova'], en: ['test'] },
      area: 'test',
      page: 'anywhere',
      args: SESSION_ARG,
      effect: 'write',
      risk: 'act',
      undo: 'none',
      pre: () => null,
      describe: ({ args }) => `Hold ${args.sessionId}`,
      run: async ({ args }) => {
        log.push(`hold:start:${args.sessionId}`);
        await state.hold.promise;
        log.push(`hold:end:${args.sessionId}`);
        return { isOk: true, touched: [{ kind: 'session', id: args.sessionId }] };
      },
    },
  });
  const commands = [mark, navigate, flaky, explode, send, hold, ...extra];
  const env: ActionEnv = {
    getState: store.getState,
    showToast: vi.fn(),
    copyText: async () => undefined,
    origin: 'palette',
    anchorKey: null,
    viewing: null,
  };
  const ports: VoicePorts = {
    commands,
    resolveArgs: resolveArgsDouble({ names }),
    understand: async () => null,
    env,
    readScreen: () => screenOf({ state: store.getState() }),
    readWorkspace: () => voiceWorkspaceOf({ state: store.getState() }),
    focusOf: () => [],
  };
  return {
    log,
    ports,
    failNext: ({ times }: FailParams): void => {
      state.failures = times;
    },
    release: (): void => state.hold.release(),
  };
};
