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
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  northwindFixture,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import { resolveSpokenArgs } from '../../../features/commands/resolve/resolveSpokenArgs';
import type { ResolveArgs } from '../../../features/commands/resolveArgs';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import type { VoicePorts } from '../../../features/commands/voicePorts';
import { controlOf } from '../../../features/commands/controlOf';
import { voiceTurnListOf } from '../../../test/voiceTurnListOf';

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;
let fx: ReturnType<typeof northwindFixture>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  fx = northwindFixture();
  store.setState({ ...fx.state, currentSessionId: fx.s2.id });
});

type PortsParams = {
  readonly understand?: VoicePorts['understand'];
  readonly resolveArgs?: ResolveArgs;
};

const portsOf = ({
  understand = async () => null,
  resolveArgs = resolveSpokenArgs,
}: PortsParams): VoicePorts => ({
  ...voiceTestKit({ store, extra: commandMap }).ports,
  resolveArgs,
  understand,
});

type SayParams = {
  readonly text: string;
  readonly ports: VoicePorts;
};

const say = async ({ text, ports }: SayParams) =>
  store.getState().submitUtterance({ text, language: null, source: 'typed', ports });

describe('the fast lane inside submitUtterance', () => {
  it('runs a one-step phrase on the session it names and never asks the coordinator', async () => {
    const pinSession = vi.fn(async () => undefined);
    store.setState({ pinSession });
    const understand = vi.fn(async () => null);

    await say({ text: 'pin the webhook retry session', ports: portsOf({ understand }) });

    expect(understand).not.toHaveBeenCalled();
    expect(pinSession).toHaveBeenCalledTimes(1);
    expect(pinSession).toHaveBeenCalledWith(fx.s2.id);
  });

  it('reads "this" as the session on the screen', async () => {
    const renameTask = vi.fn(async () => undefined);
    store.setState({ renameTask });
    const understand = vi.fn(async () => null);

    await say({
      text: 'rinomina la sessione in Signatures',
      ports: portsOf({ understand }),
    });

    expect(understand).not.toHaveBeenCalled();
    expect(renameTask).toHaveBeenCalledWith(fx.s2.id, 'Signatures');
  });

  it.each(['Fido, pin the webhook retry session', 'Goodboy, pin the webhook retry session'])(
    'runs "%s" as if the name was not said, and shows the words as they were',
    async (text) => {
      const pinSession = vi.fn(async () => undefined);
      store.setState({ pinSession });
      const understand = vi.fn(async () => null);

      await say({ text, ports: portsOf({ understand }) });

      expect(understand).not.toHaveBeenCalled();
      expect(pinSession).toHaveBeenCalledWith(fx.s2.id);
      expect(store.getState().voiceHeard?.said).toBe(text);
    },
  );

  it('hands the coordinator the sentence without the name', async () => {
    const understand = vi.fn(async () => null);

    await say({ text: 'Fido, pin the zzzz session', ports: portsOf({ understand }) });

    expect(understand).toHaveBeenCalledWith({ text: 'pin the zzzz session', language: null });
  });

  it('asks which session when two names are close, without the coordinator', async () => {
    const understand = vi.fn(async () => null);

    await say({ text: 'open the webhooks session', ports: portsOf({ understand }) });

    const pending = store.getState().voicePlan?.steps[0]?.pending;
    expect(understand).not.toHaveBeenCalled();
    expect(pending?.kind === 'clarify' ? pending.candidates.map((c) => c.value) : []).toEqual([
      fx.s2.id,
      fx.s3.id,
    ]);
  });

  it('hands a phrase that joins two verbs to the coordinator untouched', async () => {
    const pinSession = vi.fn(async () => undefined);
    store.setState({ pinSession });
    const understand = vi.fn(async () => null);
    const text = 'pin the webhook retry session and mark it read';

    await say({ text, ports: portsOf({ understand }) });

    expect(understand).toHaveBeenCalledTimes(1);
    expect(understand).toHaveBeenCalledWith({ text, language: null });
    expect(pinSession).not.toHaveBeenCalled();
  });

  it('hands a phrase to the coordinator when the name matches nothing', async () => {
    const pinSession = vi.fn(async () => undefined);
    store.setState({ pinSession });
    const understand = vi.fn(async () => null);

    const verdict = await say({
      text: 'pin the zzzz session',
      ports: portsOf({ understand }),
    });

    expect(understand).toHaveBeenCalledTimes(1);
    expect(verdict).toBe('notUnderstood');
    expect(pinSession).not.toHaveBeenCalled();
  });

  it('hands a phrase with no match to the coordinator, and a plan from it still runs', async () => {
    const pinSession = vi.fn(async () => undefined);
    store.setState({ pinSession });
    const understand = vi.fn(async () => [
      { commandId: 'session.pin', args: { session: { spoken: 'webhook signatures' } } },
    ]);

    await say({ text: 'metti in cima quella dei webhook', ports: portsOf({ understand }) });

    expect(understand).toHaveBeenCalledTimes(1);
    expect(pinSession).toHaveBeenCalledWith(fx.s3.id);
  });

  it('keeps only the latest phrase: a late fast answer for an old phrase is dropped', async () => {
    const pinSession = vi.fn(async () => undefined);
    const renameTask = vi.fn(async () => undefined);
    store.setState({ pinSession, renameTask });
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    let calls = 0;
    const resolveArgs: ResolveArgs = async (request) => {
      calls += 1;
      if (calls === 1) {
        await gate;
      }
      return resolveSpokenArgs(request);
    };
    const ports = portsOf({ resolveArgs });

    const first = say({ text: 'pin the webhook retry session', ports });
    await say({ text: 'rename this session to Signatures', ports });
    release();
    const verdict = await first;

    expect(verdict).toBe('empty');
    expect(renameTask).toHaveBeenCalledWith(fx.s2.id, 'Signatures');
    expect(pinSession).not.toHaveBeenCalled();
  });
});

describe('control words after a fast plan', () => {
  it('a yes in Italian confirms the delete that waits on its own session', async () => {
    const deleteTask = vi.fn(async () => undefined);
    store.setState({ deleteTask });
    const ports = portsOf({});

    await say({ text: 'elimina la sessione parquet', ports });

    expect(store.getState().voicePlan?.steps[0]?.pending?.kind).toBe('confirm');
    expect(deleteTask).not.toHaveBeenCalled();

    await say({ text: 'conferma', ports });

    expect(deleteTask).toHaveBeenCalledTimes(1);
    expect(deleteTask).toHaveBeenCalledWith(fx.s4.id);
  });

  it('"Fido, conferma" confirms the delete that waits, the same without the name', async () => {
    const deleteTask = vi.fn(async () => undefined);
    store.setState({ deleteTask });
    const ports = portsOf({});

    await say({ text: 'elimina la sessione parquet', ports });

    expect(store.getState().voicePlan?.steps[0]?.pending?.kind).toBe('confirm');
    expect(deleteTask).not.toHaveBeenCalled();

    await say({ text: 'Fido, conferma', ports });

    expect(deleteTask).toHaveBeenCalledTimes(1);
    expect(deleteTask).toHaveBeenCalledWith(fx.s4.id);
  });

  it('a bare "annulla" cancels the delete that waits and nothing runs', async () => {
    const deleteTask = vi.fn(async () => undefined);
    store.setState({ deleteTask });
    const ports = portsOf({});
    await say({ text: 'delete the parquet session', ports });

    await say({ text: 'annulla', ports });

    expect(store.getState().voicePlan?.status).toBe('cancelled');
    expect(deleteTask).not.toHaveBeenCalled();
  });

  it('"annulla l\'ultimo" puts back the name that the last phrase changed', async () => {
    const renameTask = vi.fn(async () => undefined);
    store.setState({ renameTask });
    const ports = portsOf({});
    await say({ text: 'rename this session to Signatures', ports });

    await say({ text: "annulla l'ultimo", ports });

    expect(renameTask).toHaveBeenLastCalledWith(fx.s2.id, fx.s2.goal);
    expect(voiceTurnListOf({ state: store.getState() })[0]?.status).toBe('undone');
  });

  it('"ripeti" runs the step that failed again', async () => {
    store.setState({
      renameTask: vi.fn(async () => {
        throw new Error('db down');
      }),
    });
    const ports = portsOf({});
    await say({ text: 'rename this session to Signatures', ports });

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');

    const renameTask = vi.fn(async () => undefined);
    store.setState({ renameTask });
    await say({ text: 'ripeti', ports });

    expect(renameTask).toHaveBeenCalledWith(fx.s2.id, 'Signatures');
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
  });

  it('a "ferma" with nothing running goes on to the lanes like any other phrase', async () => {
    const understand = vi.fn(async () => null);

    await say({ text: 'ferma', ports: portsOf({ understand }) });

    expect(understand).toHaveBeenCalledTimes(1);
  });
});

describe('the control words of the command language list', () => {
  it.each([
    ['sì', 'confirm'],
    ['yes', 'confirm'],
    ['conferma', 'confirm'],
    ['oui', 'confirm'],
    ['ja', 'confirm'],
    ['no', 'cancel'],
    ['annulla', 'cancel'],
    ['cancel', 'cancel'],
    ['stop', 'cancel'],
    ['ferma', 'cancel'],
    ['cancela', 'cancel'],
    ['abbrechen', 'cancel'],
    ['undo', 'undo'],
    ["annulla l'ultimo", 'undo'],
    ['rückgängig', 'undo'],
    ['ripeti', 'retry'],
    ['réessaie', 'retry'],
    ['la prima', 'pick'],
    ['the second one', 'pick'],
  ])('"%s" is a %s', (said, kind) => {
    expect(controlOf({ text: said, commands: commandMap })?.kind).toBe(kind);
  });

  it('reads the position of a pick', () => {
    expect(controlOf({ text: 'the second one', commands: commandMap })?.index).toBe(2);
    expect(controlOf({ text: 'la prima', commands: commandMap })?.index).toBe(1);
  });

  it('leaves a phrase that only contains a control word to the lanes', () => {
    expect(controlOf({ text: 'stop the reviewer', commands: commandMap })).toBeNull();
    expect(controlOf({ text: 'no way to know', commands: commandMap })).toBeNull();
  });
});
