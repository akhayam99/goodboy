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

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  resolveArgsDouble,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import type { AnyVoiceCommand } from '../voiceCommand';

const first = aSession({ goal: 'Retry webhooks without double credit' });
const second = aSession({ goal: 'Check webhook signatures' });

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({ sessions: [first, second], currentSessionId: first.id });
});

const byId = ({ id }: { readonly id: string }): AnyVoiceCommand => {
  const found = commandMap.find((command) => command.id === id);
  if (found === undefined) {
    throw new Error(`missing ${id}`);
  }
  return found;
};

const candidatesOf = () =>
  [first, second].map((session) => ({ label: session.goal, detail: null, value: session.id }));

describe('voice.confirm and voice.cancel', () => {
  it('confirm runs the step that waits, with the target it named', async () => {
    const deleteTask = vi.fn(async () => undefined);
    store.setState({ deleteTask });
    const kit = voiceTestKit({ store, extra: commandMap });
    await store.getState().startPlan({
      planId: 'c1',
      utterance: 'delete it',
      ports: kit.ports,
      steps: [{ commandId: 'session.delete', args: { session: second.id } }],
    });

    expect(deleteTask).not.toHaveBeenCalled();

    const outcome = await byId({ id: 'voice.confirm' }).run({ args: {}, env: kit.ports.env });

    expect(outcome.isOk).toBe(true);
    expect(deleteTask).toHaveBeenCalledWith(second.id);
  });

  it('cancel stops the plan and nothing runs, and a second cancel has nothing to cancel', async () => {
    const deleteTask = vi.fn(async () => undefined);
    store.setState({ deleteTask });
    const kit = voiceTestKit({ store, extra: commandMap });
    await store.getState().startPlan({
      planId: 'c2',
      utterance: 'delete it',
      ports: kit.ports,
      steps: [{ commandId: 'session.delete', args: { session: second.id } }],
    });

    const outcome = await byId({ id: 'voice.cancel' }).run({ args: {}, env: kit.ports.env });

    expect(outcome.isOk).toBe(true);
    expect(store.getState().voicePlan?.status).toBe('cancelled');
    expect(deleteTask).not.toHaveBeenCalled();
    expect(byId({ id: 'voice.cancel' }).pre({ args: {}, state: store.getState() })).toEqual({
      reason: 'There is nothing to cancel.',
    });
  });

  it('confirm says nothing is waiting when no step waits', () => {
    expect(byId({ id: 'voice.confirm' }).pre({ args: {}, state: store.getState() })).toEqual({
      reason: 'Nothing is waiting for a yes.',
    });
  });
});

describe('voice.pick', () => {
  it('picks the numbered candidate of the question on the page, counting from one', async () => {
    const pinSession = vi.fn(async () => undefined);
    store.setState({ pinSession });
    const kit = voiceTestKit({ store, extra: commandMap });
    const ports = {
      ...kit.ports,
      resolveArgs: resolveArgsDouble({
        names: {},
        ambiguous: { webhook: { question: 'Which session?', candidates: candidatesOf() } },
      }),
    };
    await store.getState().startPlan({
      planId: 'p1',
      utterance: 'rename the webhook one',
      ports,
      steps: [{ commandId: 'session.pin', args: { session: { spoken: 'webhook' } } }],
    });
    const pick = byId({ id: 'voice.pick' });

    expect(pick.pre({ args: { index: 3 }, state: store.getState() })).toEqual({
      reason: "That choice isn't on the list.",
    });

    const outcome = await pick.run({ args: { index: 2 }, env: ports.env });

    expect(outcome.isOk).toBe(true);
    expect(store.getState().voicePlan?.steps[0]?.resolved).toEqual({ session: second.id });
    expect(pinSession).toHaveBeenCalledTimes(1);
    expect(pinSession).toHaveBeenCalledWith(second.id);
  });

  it('says nothing is waiting when there is no question', () => {
    expect(byId({ id: 'voice.pick' }).pre({ args: { index: 1 }, state: store.getState() })).toEqual(
      {
        reason: 'Nothing is waiting for a choice.',
      },
    );
  });
});

describe('voice.undoLast and voice.repeat', () => {
  it('undoes the newest thing that can be undone, from the history', async () => {
    const renameTask = vi.fn(async () => undefined);
    store.setState({ renameTask });
    const kit = voiceTestKit({ store, extra: commandMap });
    await store.getState().startPlan({
      planId: 'u1',
      utterance: 'rename it',
      ports: kit.ports,
      steps: [{ commandId: 'session.rename', args: { session: second.id, title: 'Signatures' } }],
    });

    const outcome = await byId({ id: 'voice.undoLast' }).run({ args: {}, env: kit.ports.env });

    expect(outcome.isOk).toBe(true);
    expect(renameTask).toHaveBeenLastCalledWith(second.id, 'Check webhook signatures');
    expect(byId({ id: 'voice.undoLast' }).pre({ args: {}, state: store.getState() })).toEqual({
      reason: 'There is nothing to undo.',
    });
  });

  it('repeat reruns the step that failed and has nothing to repeat otherwise', async () => {
    const renameTask = vi.fn(async () => {
      throw new Error('db down');
    });
    store.setState({ renameTask });
    const kit = voiceTestKit({ store, extra: commandMap });
    const repeat = byId({ id: 'voice.repeat' });

    expect(repeat.pre({ args: {}, state: store.getState() })).toEqual({
      reason: 'There is nothing to repeat.',
    });

    await store.getState().startPlan({
      planId: 'r1',
      utterance: 'rename it',
      ports: kit.ports,
      steps: [{ commandId: 'session.rename', args: { session: second.id, title: 'Signatures' } }],
    });
    store.setState({ renameTask: vi.fn(async () => undefined) });

    const outcome = await repeat.run({ args: {}, env: kit.ports.env });

    expect(outcome.isOk).toBe(true);
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
  });
});
