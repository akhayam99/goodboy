vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);

import { aSession } from '@goodboy/types/testing';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveSpokenArgs } from '../../../features/commands/resolve/resolveSpokenArgs';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import { cardViewOf, type CardView } from '../../../features/voice/cardViewOf';
import { heardTurnIdOf } from '../../../features/voice/heardTurnIdOf';
import { planHereOf } from '../../../features/voice/planHereOf';
import { replyTargetOf } from '../../../features/voice/reply/replyTargetOf';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  northwindFixture,
  resetStoryStore,
  scriptedVoiceModel,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../storyHarness';

type SayParams = {
  readonly text: string;
  readonly isOpenMic?: boolean;
};

const ANSWER = 'You have two meetings today.';

let store: StoryStore;
let commands: ReadonlyArray<AnyVoiceCommand>;
let model: ReturnType<typeof scriptedVoiceModel>;
let ports: ReturnType<typeof voiceTestKit>['ports'];

const say = ({ text, isOpenMic = false }: SayParams) =>
  store.getState().submitUtterance({ text, language: 'en', source: 'voice', isOpenMic, ports });

const cardOf = (): CardView => {
  const state = store.getState();
  const heard = state.voiceHeard;
  return cardViewOf({
    mic: 'ready',
    isListeningOn: false,
    heard,
    plan: planHereOf({ state }),
    heardTurn: heard === null ? null : (state.voiceTurns[heardTurnIdOf({ heard })] ?? null),
    choiceTurn: null,
    spoken: null,
    dismissedKey: null,
    note: null,
    noticeDismissedKey: null,
  });
};

beforeAll(async () => {
  store = await importStore();
  commands = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  model = scriptedVoiceModel();
  stubStoryInvoke({ summarize_session: model.summarize, summarize_cancel: null });
  const fx = northwindFixture();
  store.setState({
    ...fx.state,
    sessions: [
      aSession({ goal: 'Fix the export rounding', workspaceId: fx.workspace.id }),
      aSession({ goal: 'Fix the export totals', workspaceId: fx.workspace.id }),
    ],
    currentSessionId: null,
  });
  ports = { ...voiceTestKit({ store, extra: commands }).ports, resolveArgs: resolveSpokenArgs };
  model.say({
    text: JSON.stringify({
      calls: [{ tool: 'session.open', args: { session: { spoken: 'export' } } }],
      final: true,
    }),
  });
  await say({ text: 'bring up the one on the export' });
  expect(cardOf().kind).toBe('question');
});

describe('a question whose choices do not fit', () => {
  it('closes on none of them, asks no model and leaves nothing on the card', async () => {
    const asked = model.prompts.length;

    await say({ text: 'None of them.' });

    expect(cardOf().kind).toBe('none');
    expect(store.getState().voicePlan?.status).toBe('cancelled');
    expect(model.prompts).toHaveLength(asked);
  });

  it('closes and does what follows in the same breath', async () => {
    model.say({
      text: JSON.stringify({
        calls: [{ tool: 'place.open', args: { place: 'board' } }],
        final: true,
      }),
    });

    await say({ text: 'None of them, open the board' });

    expect(store.getState().voicePlan?.steps.map((step) => step.commandId)).toEqual(['place.open']);
    expect(store.getState().voicePlan?.status).toBe('done');
    expect(cardOf().kind).toBe('done');
  });

  it('never covers the answer to a newer phrase', async () => {
    model.say({ text: JSON.stringify({ calls: [{ tool: 'say', args: { text: ANSWER } }] }) });

    await say({ text: 'how does my day look' });

    expect(cardOf()).toMatchObject({ kind: 'answer', markdown: ANSWER });
    expect(replyTargetOf({ state: store.getState() })?.markdown).toBe(ANSWER);
  });

  it('stays open when the open microphone hears words said to someone else', async () => {
    model.say({ text: JSON.stringify({ notForMe: true }) });

    await say({ text: 'pass me the coffee', isOpenMic: true });

    expect(cardOf().kind).toBe('question');
  });
});
