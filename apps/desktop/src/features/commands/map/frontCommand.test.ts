vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { aSession } from '@goodboy/types/testing';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import type { CommandEffect } from '../commandEffect';
import { riskOf } from '../riskOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { frontCommand } from './frontCommand';

const A = aSession({ goal: 'Retry the webhook in payments-api' });
const B = aSession({ goal: 'Refund the duplicate payout' });

type SessionArgs = {
  readonly sessionId: string;
};

type MemberParams = {
  readonly name: string;
  readonly offeredOn: string;
  readonly effect: CommandEffect;
  readonly log: Array<string>;
};

const memberOf = ({ name, offeredOn, effect, log }: MemberParams): AnyVoiceCommand =>
  commandFromStoreWrite<SessionArgs>({
    command: {
      id: `test.${name}`,
      phrases: { it: [name], en: [name] },
      area: 'test',
      page: 'anywhere',
      args: { sessionId: { kind: 'session' } },
      effect,
      risk: effect === 'navigate' ? 'read' : 'act',
      undo: 'none',
      pre: ({ state }) =>
        state.currentSessionId === offeredOn ? null : { reason: `${name} is not offered here.` },
      describe: ({ args }) => `${name} ${args.sessionId}`,
      run: async ({ args }) => {
        log.push(`${name}:${args.sessionId}`);
        return { isOk: true, touched: [{ kind: 'session', id: args.sessionId }] };
      },
    },
  });

let store: StoryStore;
let log: Array<string>;
let front: AnyVoiceCommand;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({ sessions: [A, B], currentSessionId: A.id });
  log = [];
  front = frontCommand({
    id: 'test.fixAnyway',
    verb: 'Fix anyway',
    phrases: { it: ['sistemalo comunque'], en: ['fix it anyway'] },
    members: [
      memberOf({ name: 'dismiss', offeredOn: A.id, effect: 'write', log }),
      memberOf({ name: 'agentFix', offeredOn: B.id, effect: 'navigate', log }),
    ],
  });
});

const say = async (): Promise<void> => {
  const kit = voiceTestKit({ store, extra: [front] });
  await store.getState().startPlan({
    utterance: 'fix it anyway',
    ports: kit.ports,
    steps: [{ commandId: 'test.fixAnyway', args: { sessionId: A.id } }],
  });
};

describe('one voice front for buttons a developer cannot tell apart', () => {
  it('runs the action offered for the named object, and only that one', async () => {
    await say();

    expect(log).toEqual([`dismiss:${A.id}`]);
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
  });

  it('runs the other action when the state offers that one', async () => {
    store.setState({ currentSessionId: B.id });

    await say();

    expect(log).toEqual([`agentFix:${A.id}`]);
  });

  it('changes nothing and says why when no action is offered', async () => {
    store.setState({ currentSessionId: null });

    await say();

    expect(log).toEqual([]);
    expect(store.getState().voicePlan?.steps[0]?.status).not.toBe('done');
  });

  it('keeps the strictest risk of what it can run', () => {
    expect(riskOf({ command: front })).toBe('act');
  });
});
