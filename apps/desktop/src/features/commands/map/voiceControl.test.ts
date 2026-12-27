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
import { CONTROL_ONLY } from '../controlOnly';
import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';
import type { VoicePorts } from '../voicePorts';
import { voiceTurnListOf } from '../../../test/voiceTurnListOf';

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
  store.setState({
    sessions: [first, second],
    currentSessionId: first.id,
    sessionPhaseRuns: { [second.id]: [] },
    sessionArtifacts: { [second.id]: [] },
    sessionPlans: { [second.id]: [] },
    sessionProjectMounts: { [second.id]: [] },
  });
});

type PortsParams = {
  readonly plans?: { readonly [said: string]: ReadonlyArray<PlanInputStep> };
};

const portsOf = ({ plans = {} }: PortsParams): VoicePorts => {
  const kit = voiceTestKit({ store, extra: commandMap });
  return {
    ...kit.ports,
    resolveArgs: resolveArgsDouble({
      names: {},
      ambiguous: {
        webhook: {
          question: 'Which session?',
          candidates: [first, second].map((session) => ({
            label: session.goal,
            detail: null,
            value: session.id,
          })),
        },
      },
    }),
    understand: async ({ text }) => plans[text] ?? null,
  };
};

type SayParams = {
  readonly text: string;
  readonly ports: VoicePorts;
};

const say = async ({ text, ports }: SayParams) =>
  store.getState().submitUtterance({ text, language: null, source: 'typed', ports });

describe('the control lane', () => {
  it('ctl-01 a yes runs the step that waits on its own target, and no new plan appears', async () => {
    const deleteTask = vi.fn(async () => undefined);
    store.setState({ deleteTask });
    const ports = portsOf({
      plans: { 'delete it': [{ commandId: 'session.delete', args: { session: second.id } }] },
    });
    await say({ text: 'delete it', ports });
    const waiting = store.getState().voicePlan;

    expect(waiting?.steps[0]?.pending?.kind).toBe('confirm');
    expect(deleteTask).not.toHaveBeenCalled();

    await say({ text: 'sì', ports });

    expect(store.getState().voicePlan?.id).toBe(waiting?.id);
    expect(voiceTurnListOf({ state: store.getState() })).toHaveLength(1);
    expect(deleteTask).toHaveBeenCalledTimes(1);
    expect(deleteTask).toHaveBeenCalledWith(second.id);
  });

  it('ctl-01b a yes heard as C runs the step that waits', async () => {
    const deleteTask = vi.fn(async () => undefined);
    store.setState({ deleteTask });
    const ports = portsOf({
      plans: { 'delete it': [{ commandId: 'session.delete', args: { session: second.id } }] },
    });
    await say({ text: 'delete it', ports });

    await say({ text: 'C,', ports });

    expect(deleteTask).toHaveBeenCalledWith(second.id);
  });

  it('ctl-08b a cancel heard as Annul cancels the plan that waits', async () => {
    const deleteTask = vi.fn(async () => undefined);
    store.setState({ deleteTask });
    const ports = portsOf({
      plans: { 'delete it': [{ commandId: 'session.delete', args: { session: second.id } }] },
    });
    await say({ text: 'delete it', ports });

    await say({ text: 'Annul', ports });

    expect(store.getState().voicePlan?.status).toBe('cancelled');
    expect(deleteTask).not.toHaveBeenCalled();
  });

  it('ctl-01c a lone C with nothing waiting is not a yes', async () => {
    const deleteTask = vi.fn(async () => undefined);
    store.setState({ deleteTask });
    const ports = portsOf({});
    await say({ text: 'C,', ports });

    expect(deleteTask).not.toHaveBeenCalled();
    expect(store.getState().voicePlan?.status).not.toBe('done');
  });

  it('ctl-08 never mind cancels the plan that waits and nothing runs', async () => {
    const deleteTask = vi.fn(async () => undefined);
    store.setState({ deleteTask });
    const ports = portsOf({
      plans: { 'delete it': [{ commandId: 'session.delete', args: { session: second.id } }] },
    });
    await say({ text: 'delete it', ports });

    await say({ text: 'never mind', ports });

    expect(store.getState().voicePlan?.status).toBe('cancelled');
    expect(deleteTask).not.toHaveBeenCalled();
  });

  it('ctl-07 the second one picks candidate 2 of the open question', async () => {
    const pinSession = vi.fn(async () => undefined);
    store.setState({ pinSession });
    const ports = portsOf({
      plans: {
        'pin the webhook one': [
          { commandId: 'session.pin', args: { session: { spoken: 'webhook' } } },
        ],
      },
    });
    await say({ text: 'pin the webhook one', ports });

    expect(store.getState().voicePlan?.steps[0]?.pending?.kind).toBe('clarify');

    await say({ text: 'the second one', ports });

    expect(store.getState().voicePlan?.steps[0]?.resolved).toEqual({ session: second.id });
    expect(pinSession).toHaveBeenCalledTimes(1);
    expect(pinSession).toHaveBeenCalledWith(second.id);
  });

  it('a pick past the end of the list changes nothing and goes to the coordinator', async () => {
    const understand = vi.fn(async () => null);
    const ports = {
      ...portsOf({
        plans: {
          'pin the webhook one': [
            { commandId: 'session.pin', args: { session: { spoken: 'webhook' } } },
          ],
        },
      }),
    };
    await say({ text: 'pin the webhook one', ports });

    await say({ text: 'the third one', ports: { ...ports, understand } });

    expect(understand).toHaveBeenCalledTimes(1);
  });

  it('ctl-04 undo that undoes the newest entry that can be undone', async () => {
    const renameTask = vi.fn(async () => undefined);
    store.setState({ renameTask });
    const ports = portsOf({
      plans: {
        'rename it': [
          { commandId: 'session.rename', args: { session: second.id, title: 'Signatures' } },
        ],
      },
    });
    await say({ text: 'rename it', ports });

    await say({ text: 'undo that', ports });

    expect(renameTask).toHaveBeenLastCalledWith(second.id, 'Check webhook signatures');
    expect(voiceTurnListOf({ state: store.getState() })[0]?.status).toBe('undone');
  });

  it('ctl-05 try again reruns the step that failed', async () => {
    store.setState({
      renameTask: vi.fn(async () => {
        throw new Error('db down');
      }),
    });
    const ports = portsOf({
      plans: {
        'rename it': [
          { commandId: 'session.rename', args: { session: second.id, title: 'Signatures' } },
        ],
      },
    });
    await say({ text: 'rename it', ports });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');

    store.setState({ renameTask: vi.fn(async () => undefined) });
    await say({ text: 'riprova', ports });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
  });

  it('a yes with nothing waiting goes to the coordinator like any other phrase', async () => {
    const understand = vi.fn(async () => null);
    const ports = { ...portsOf({}), understand };

    await say({ text: 'yes', ports });

    expect(understand).toHaveBeenCalledTimes(1);
  });
});

describe('a control command inside a plan', () => {
  it('neg-05 refuses a plan that holds a yes, and the merge before it never runs', async () => {
    const deleteTask = vi.fn(async () => undefined);
    store.setState({ deleteTask });
    const ports = portsOf({
      plans: {
        'delete it and say yes': [
          { commandId: 'session.delete', args: { session: second.id } },
          { commandId: 'voice.confirm', args: {} },
        ],
      },
    });

    await say({ text: 'delete it and say yes', ports });

    const plan = store.getState().voicePlan;
    expect(plan?.status).toBe('failed');
    expect(plan?.steps.map((step) => step.status)).toEqual(['skipped', 'skipped']);
    expect(plan?.steps[0]?.reason).toBe(CONTROL_ONLY);
    expect(deleteTask).not.toHaveBeenCalled();
  });

  it('a control command run on its own refuses', async () => {
    const confirm = commandMap.find((command) => command.id === 'voice.confirm');
    const kit = voiceTestKit({ store, extra: commandMap });

    expect(confirm?.pre({ args: {}, state: store.getState() })).toEqual({ reason: CONTROL_ONLY });
    expect(await confirm?.run({ args: {}, env: kit.ports.env })).toEqual({
      isOk: false,
      reason: CONTROL_ONLY,
    });
  });
});
