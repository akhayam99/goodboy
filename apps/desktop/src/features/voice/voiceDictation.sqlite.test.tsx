// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../shared/platform', () => ({ currentPlatform: () => 'darwin' }));

import { Fragment, createRef } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { holdClock } from '../../test/holdClock';
import { TAP_MAX_MS } from './tapOrHoldOf';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { CommandCenter } from '../../app/components/AppTopBar/CommandCenter';
import { PaletteInputRow } from '../palette/components/PaletteOverlay/PaletteInputRow';
import { AgentComposer } from '../../shared/components/AgentComposer';
import { PromptField } from '../../shared/components/PromptField';
import {
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  voiceTestKit,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../store/storyHarness';
import { NAMES } from '../../shared/utils/names';
import { VoiceControlBridge } from './components/VoiceControlBridge';
import { DICTATION_TARGETS } from '../../shared/dictation/dictationTargets';
import { hearTranscript } from './hearTranscript';
import { DICTATION_CLOSED_ERROR } from './dictationClosedError';
import { loadVoiceEngine } from './loadVoiceEngine';
import type { VoiceTranscript } from './voiceTypes';
import { voiceTurnListOf } from '../../test/voiceTurnListOf';

type TargetKind = 'message' | 'ask' | 'palette';

type Phrase = {
  readonly said: string;
  readonly written: string;
  readonly kind: TargetKind;
};

const PHRASES: ReadonlyArray<Phrase> = [
  {
    said: 'aggiungi un test per payments-api a capo poi fai il deploy',
    written: 'aggiungi un test per payments-api\npoi fai il deploy',
    kind: 'message',
  },
  {
    said: 'ehm cioè controlla il ledger-core virgola poi apri la PR',
    written: 'controlla il ledger-core, poi apri la PR',
    kind: 'ask',
  },
  {
    said: 'quale test fallisce in notify-relay punto interrogativo',
    written: 'quale test fallisce in notify-relay?',
    kind: 'palette',
  },
  {
    said: 'mergia la PR di payments-api punto',
    written: 'mergia la PR di payments-api.',
    kind: 'message',
  },
  {
    said: 'uhm so run the tests for Harborline comma then push',
    written: 'run the tests for Harborline, then push',
    kind: 'message',
  },
  {
    said: 'add a retry to the webhook new line then log it period',
    written: 'add a retry to the webhook\nthen log it.',
    kind: 'ask',
  },
  {
    said: 'why did Northwind fail question mark',
    written: 'why did Northwind fail?',
    kind: 'palette',
  },
  {
    said: 'fai il rollback del deploy di Cascadia virgola poi dimmi se il build è green',
    written: 'fai il rollback del deploy di Cascadia, poi dimmi se il build è green',
    kind: 'message',
  },
  {
    said: 'apri la session di Acme e fai il check dei log punto a capo grazie',
    written: 'apri la session di Acme e fai il check dei log.\ngrazie',
    kind: 'message',
  },
  {
    said: 'so what did Robin Hale change in ledger-core',
    written: 'what did Robin Hale change in ledger-core',
    kind: 'ask',
  },
  {
    said: 'cioè perché notify-relay manda due email punto interrogativo',
    written: 'perché notify-relay manda due email?',
    kind: 'palette',
  },
  {
    said: 'ehm rilancia il job di Harborline comma e dimmi quando finisce period',
    written: 'rilancia il job di Harborline, e dimmi quando finisce.',
    kind: 'message',
  },
];

const KEPT_AS_WORDS: ReadonlyArray<Pick<Phrase, 'said' | 'written'>> = [
  { said: 'il punto di accesso di payments-api', written: 'il punto di accesso di payments-api' },
  { said: 'usa la virgola mobile per Harborline', written: 'usa la virgola mobile per Harborline' },
  { said: 'metti a capo del team Acme il job', written: 'metti a capo del team Acme il job' },
  {
    said: 'il punto interrogativo nel messaggio di ledger-core è sbagliato',
    written: 'il punto interrogativo nel messaggio di ledger-core è sbagliato',
  },
  {
    said: 'wait for a period of time on Northwind',
    written: 'wait for a period of time on Northwind',
  },
  {
    said: 'the comma separated list in notify-relay',
    written: 'the comma separated list in notify-relay',
  },
  { said: 'I think so', written: 'I think so' },
  { said: 'wait so that the retry runs', written: 'wait so that the retry runs' },
  { said: 'controlla cioè il log di Cascadia', written: 'controlla cioè il log di Cascadia' },
];

const CAPTURE = 'voice-capture-1';
const INTRO = 'Intro. ';
const OUTRO = 'Outro.';

let store: StoryStore;
let draft = '';
let sent: string[] = [];
let otherDraft = '';
let isSwitched = false;
let rerender: () => void = () => undefined;

beforeAll(async () => {
  store = await importStore();
  await loadVoiceEngine();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  holdClock.start();
  await resetStoryStore();
  await openStorySqlite();
  draft = '';
  otherDraft = '';
  isSwitched = false;
  sent = [];
  stubStoryInvoke({
    voice_capture_start: () => ({ captureId: CAPTURE }),
    voice_capture_keep: () => null,
    voice_capture_stop: () => null,
    voice_capture_cancel: () => null,
    voice_engine_warm: () => undefined,
  });
});

afterEach(() => {
  cleanup();
});

type CallParams = {
  readonly command: string;
};

const callsTo = ({ command }: CallParams) =>
  storySpies.tauriInvoke.mock.calls.filter((call) => call[0] === command);

const onChange = (next: string): void => {
  draft = next;
  act(() => rerender());
};

const onSubmit = (): void => {
  sent.push(draft);
};

type FieldParams = {
  readonly kind: TargetKind;
};

const fieldOf = ({ kind }: FieldParams) => {
  if (kind === 'message') {
    return (
      <PromptField
        kind="message"
        label="Message to the agent"
        value={draft}
        onChange={onChange}
        onSubmit={onSubmit}
        dictationTarget={DICTATION_TARGETS.agentMessage}
      />
    );
  }
  if (kind === 'ask') {
    return (
      <AgentComposer
        label="Ask about this session"
        placeholder="Ask"
        text={draft}
        onTextChange={onChange}
        onSubmit={onSubmit}
        attach="none"
        minRows={1}
        maxRows={6}
        dictationTarget={DICTATION_TARGETS.askSession}
      />
    );
  }
  return (
    <PaletteInputRow
      inputRef={createRef<HTMLInputElement>()}
      value={draft}
      placeholder="Search"
      ariaLabel={NAMES.searchOrRun}
      listboxId="palette-list"
      activeDescendant={undefined}
      chip={null}
      modeSwitch={null}
      onChange={onChange}
      onKeyDown={onSubmit}
    />
  );
};

const NAME_OF: Readonly<Record<TargetKind, string>> = {
  message: 'Message to the agent',
  ask: 'Ask about this session',
  palette: NAMES.searchOrRun,
};

const PILL_NAME_OF: Readonly<Record<TargetKind, string>> = {
  message: DICTATION_TARGETS.agentMessage,
  ask: DICTATION_TARGETS.askSession,
  palette: DICTATION_TARGETS.paletteSearch,
};

const viewOf = ({ kind }: FieldParams) => (
  <>
    <VoiceControlBridge />
    <CommandCenter />
    <button type="button">Outside</button>
    {isSwitched ? (
      <PromptField
        key="other-session"
        kind="message"
        label="Message in the other session"
        value={otherDraft}
        onChange={(next) => {
          otherDraft = next;
          act(() => rerender());
        }}
        onSubmit={onSubmit}
        dictationTarget={DICTATION_TARGETS.agentMessage}
      />
    ) : (
      <Fragment key="first-session">{fieldOf({ kind })}</Fragment>
    )}
  </>
);

const mountField = ({ kind }: FieldParams): HTMLInputElement | HTMLTextAreaElement => {
  const { rerender: renderAgain } = render(viewOf({ kind }));
  rerender = () => renderAgain(viewOf({ kind }));
  const element = screen.getByRole(kind === 'palette' ? 'combobox' : 'textbox', {
    name: NAME_OF[kind],
  });
  if (!(element instanceof HTMLInputElement) && !(element instanceof HTMLTextAreaElement)) {
    throw new Error('the field is not a text field');
  }
  return element;
};

type CaretParams = {
  readonly element: HTMLInputElement | HTMLTextAreaElement;
  readonly value: string;
  readonly at: number;
};

const placeCaret = ({ element, value, at }: CaretParams): void => {
  onChange(value);
  act(() => {
    element.focus();
    element.setSelectionRange(at, at);
  });
};

const press = (): void => {
  act(() => {
    window.dispatchEvent(
      new KeyboardEvent('keydown', { code: 'Space', ctrlKey: true, cancelable: true }),
    );
  });
};

const release = (): void => {
  act(() => {
    holdClock.pass({ ms: 1000 });
    window.dispatchEvent(new KeyboardEvent('keyup', { code: 'Space', ctrlKey: true }));
  });
};

const escape = (): void => {
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
  });
};

type HearParams = {
  readonly text: string;
  readonly isFinal: boolean;
  readonly error?: string;
  readonly pending?: number;
  readonly captureId?: string;
};

const committedOf = ({
  text,
  isFinal,
  pending,
}: Required<Pick<HearParams, 'text' | 'isFinal' | 'pending'>>): string => {
  if (isFinal) {
    return text;
  }
  const words = text.split(' ');
  return words.slice(0, Math.max(0, words.length - pending)).join(' ');
};

const pendingOf = ({
  text,
  isFinal,
  pending,
}: Required<Pick<HearParams, 'text' | 'isFinal' | 'pending'>>): string => {
  if (isFinal || pending === 0) {
    return '';
  }
  return text.split(' ').slice(-pending).join(' ');
};

const transcriptOf = ({
  text,
  isFinal,
  error,
  pending = 1,
  captureId = CAPTURE,
}: HearParams): VoiceTranscript => ({
  captureId,
  committed: committedOf({ text, isFinal, pending }),
  pendingWords: pendingOf({ text, isFinal, pending }),
  language: 'it',
  isFinal,
  ...(error === undefined ? {} : { error }),
});

const hear = async (params: HearParams): Promise<void> => {
  const kit = voiceTestKit({ store });
  await act(async () => {
    await hearTranscript({
      transcript: transcriptOf(params),
      getState: store.getState,
      loadPorts: () => Promise.resolve(kit.ports),
    });
  });
};

const settleFrame = async (): Promise<void> => {
  await act(async () => {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  });
};

const startHold = async (): Promise<void> => {
  const before = callsTo({ command: 'voice_capture_start' }).length;
  press();
  await waitFor(() => expect(callsTo({ command: 'voice_capture_start' })).toHaveLength(before + 1));
  act(() => holdClock.pass({ ms: TAP_MAX_MS }));
  act(() => store.getState().setVoiceMic({ mic: 'listening' }));
};

describe('dictating into a focused field', () => {
  it.each(PHRASES.map((phrase) => [phrase.said, phrase] as const))(
    'writes "%s" at the caret, sends nothing and keeps the focus',
    async (_said, phrase) => {
      const element = mountField({ kind: phrase.kind });
      placeCaret({ element, value: `${INTRO}${OUTRO}`, at: INTRO.length });

      await startHold();
      expect(store.getState().voiceDictation?.name).toBe(PILL_NAME_OF[phrase.kind]);
      expect(store.getState().voiceHeard).toBeNull();
      expect(store.getState().voicePlan).toBeNull();

      const words = phrase.said.split(' ');
      await hear({ text: words.slice(0, 5).join(' '), isFinal: false });
      expect(draft.startsWith(INTRO)).toBe(true);
      expect(draft.endsWith(OUTRO)).toBe(true);
      expect(store.getState().voiceDictation?.pendingWords).toBe(words[4]);

      release();
      await waitFor(() => expect(callsTo({ command: 'voice_capture_stop' })).toHaveLength(1));
      await hear({ text: phrase.said, isFinal: true });
      await settleFrame();

      expect(draft).toBe(`${INTRO}${phrase.written} ${OUTRO}`);
      expect(element.selectionStart).toBe(`${INTRO}${phrase.written} `.length);
      expect(document.activeElement).toBe(element);
      expect(sent).toEqual([]);
      expect(store.getState().voiceDictation).toBeNull();
      expect(voiceTurnListOf({ state: store.getState() })).toEqual([]);
      expect(store.getState().voicePlan).toBeNull();
    },
  );

  it.each(KEPT_AS_WORDS.map((phrase) => [phrase.said, phrase] as const))(
    'keeps the words of "%s" as written',
    async (_said, phrase) => {
      const element = mountField({ kind: 'message' });
      placeCaret({ element, value: '', at: 0 });
      await startHold();
      release();
      await waitFor(() => expect(callsTo({ command: 'voice_capture_stop' })).toHaveLength(1));
      await hear({ text: phrase.said, isFinal: true });
      await settleFrame();
      expect(draft).toBe(phrase.written);
      expect(sent).toEqual([]);
    },
  );

  it('starts the second hold after the text of the first even before the caret moved', async () => {
    const element = mountField({ kind: 'message' });
    placeCaret({ element, value: INTRO, at: INTRO.length });
    await startHold();
    release();
    await waitFor(() => expect(callsTo({ command: 'voice_capture_stop' })).toHaveLength(1));
    const frames = vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(0);
    await hear({ text: 'prima frase punto', isFinal: true });
    element.setSelectionRange(0, 0);
    await startHold();
    frames.mockRestore();
    await hear({ text: 'seconda frase', isFinal: true });
    await settleFrame();
    expect(draft).toBe(`${INTRO}prima frase. seconda frase`);
  });

  it('dictates into a plain text field that no code registered, and never into a key', async () => {
    const plain = document.createElement('input');
    plain.setAttribute('aria-label', 'Session name');
    const key = document.createElement('input');
    key.setAttribute('aria-label', 'API key');
    mountField({ kind: 'message' });
    document.body.append(plain, key);

    act(() => plain.focus());
    await startHold();
    expect(store.getState().voiceDictation?.name).toBe('Session name');
    release();
    await waitFor(() => expect(callsTo({ command: 'voice_capture_stop' })).toHaveLength(1));
    await hear({ text: 'Retry of notify-relay.', isFinal: true });
    expect(plain.value).toBe('Retry of notify-relay');
    expect(draft).toBe('');

    act(() => key.focus());
    await startHold();
    expect(store.getState().voiceDictation).toBeNull();
    expect(store.getState().voiceHeard?.verdict).toBe('listening');
    plain.remove();
    key.remove();
  });

  it('keeps the phrase before it when a second hold starts at once', async () => {
    let captures = 0;
    stubStoryInvoke({
      voice_capture_start: () => {
        captures += 1;
        return { captureId: `voice-capture-${captures}` };
      },
      voice_capture_keep: () => null,
      voice_capture_stop: () => null,
      voice_capture_cancel: () => null,
      voice_engine_warm: () => undefined,
    });
    const element = mountField({ kind: 'message' });
    placeCaret({ element, value: '', at: 0 });
    await startHold();
    release();
    await waitFor(() => expect(callsTo({ command: 'voice_capture_stop' })).toHaveLength(1));
    await startHold();
    await waitFor(() => expect(callsTo({ command: 'voice_capture_keep' })).toHaveLength(2));
    expect(callsTo({ command: 'voice_capture_keep' }).map((call) => call[1])).toEqual([
      { captureId: 'voice-capture-1', awaited: [] },
      { captureId: 'voice-capture-2', awaited: ['voice-capture-1'] },
    ]);

    await hear({ text: 'Open the diff.', isFinal: true });
    expect(draft).toBe('Open the diff.');
    expect(store.getState().voiceDictation).not.toBeNull();
    await hear({ text: 'Then merge.', isFinal: true, captureId: 'voice-capture-2' });
    expect(draft).toBe('Open the diff. Then merge.');
    expect(store.getState().voiceDictation).toBeNull();
  });

  it('keeps the phrase before it when the early microphone of the second hold fails', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let starts = 0;
    stubStoryInvoke({
      voice_capture_start: () => {
        starts += 1;
        if (starts === 2) {
          throw { kind: 'failed', message: 'the microphone was lost' };
        }
        return { captureId: `voice-capture-${starts}` };
      },
      voice_capture_keep: () => null,
      voice_capture_stop: () => null,
      voice_capture_cancel: () => null,
      voice_engine_warm: () => undefined,
    });
    const element = mountField({ kind: 'message' });
    placeCaret({ element, value: '', at: 0 });
    await startHold();
    release();
    await waitFor(() => expect(callsTo({ command: 'voice_capture_stop' })).toHaveLength(1));
    await startHold();
    await waitFor(() => expect(callsTo({ command: 'voice_capture_start' })).toHaveLength(3));
    warn.mockRestore();
    expect(callsTo({ command: 'voice_capture_start' })[2]?.[1]).toMatchObject({
      isQuiet: false,
      awaited: ['voice-capture-1'],
    });

    await hear({ text: 'Open the diff.', isFinal: true });
    await hear({ text: 'Then merge.', isFinal: true, captureId: 'voice-capture-3' });
    expect(draft).toBe('Open the diff. Then merge.');
  });

  it('cuts the target name and never the words, with the whole name on hover', async () => {
    const element = mountField({ kind: 'ask' });
    placeCaret({ element, value: '', at: 0 });
    await startHold();
    await hear({ text: 'controlla il ledger-core adesso', isFinal: false });

    const pill = screen.getByLabelText(/^Dictating into /u);
    const cut = [...pill.querySelectorAll('[data-truncated-text]')].map((node) => node.textContent);

    expect(cut).toEqual([`Dictating · ${DICTATION_TARGETS.askSession}`]);
  });

  it('shows the pill with the target name and keeps the card closed while holding', async () => {
    const element = mountField({ kind: 'ask' });
    placeCaret({ element, value: '', at: 0 });
    await startHold();
    await hear({ text: 'controlla il ledger-core adesso', isFinal: false });

    const pill = screen.getByLabelText(
      /^Dictating into Ask about this session, release .* to stop$/u,
    );
    expect(pill.textContent).toContain(`Dictating · ${DICTATION_TARGETS.askSession}`);
    expect(pill.textContent).toContain('controlla il ledger-core');
    expect(pill.querySelector('[data-heard-unsure]')?.textContent).toBe(' adesso');
    expect(draft).not.toContain('adesso');
    expect(screen.queryByRole('region', { name: NAMES.voice })).toBeNull();
  });

  it('removes only the text of this hold on Esc and drops the late answer', async () => {
    const element = mountField({ kind: 'message' });
    placeCaret({ element, value: `${INTRO}${OUTRO}`, at: INTRO.length });
    await startHold();
    await hear({ text: 'aggiungi un test per payments-api poi fai il deploy', isFinal: false });
    expect(draft).not.toBe(`${INTRO}${OUTRO}`);

    escape();
    await settleFrame();

    expect(draft).toBe(`${INTRO}${OUTRO}`);
    expect(store.getState().voiceDictation).toBeNull();
    expect(callsTo({ command: 'voice_capture_cancel' })).toHaveLength(1);
    expect(document.activeElement).toBe(element);

    await hear({ text: 'aggiungi un test per payments-api poi fai il deploy', isFinal: true });
    expect(draft).toBe(`${INTRO}${OUTRO}`);
    expect(sent).toEqual([]);
  });

  it('gives back the text that was selected on Esc, still selected', async () => {
    const element = mountField({ kind: 'message' });
    const picked = 'check ledger-core';
    placeCaret({ element, value: `${INTRO}${picked}${OUTRO}`, at: INTRO.length });
    element.setSelectionRange(INTRO.length, INTRO.length + picked.length);
    await startHold();
    await hear({ text: 'aggiungi un test per payments-api', isFinal: false });
    expect(draft).not.toContain(picked);

    escape();
    await settleFrame();

    expect(draft).toBe(`${INTRO}${picked}${OUTRO}`);
    expect(element.value.slice(element.selectionStart ?? 0, element.selectionEnd ?? 0)).toBe(
      picked,
    );
  });

  it('keeps what the user typed meanwhile when Esc restores', async () => {
    const element = mountField({ kind: 'message' });
    placeCaret({ element, value: `${INTRO}${OUTRO}`, at: INTRO.length });
    await startHold();
    await hear({ text: 'aggiungi un test per payments-api poi fai il deploy', isFinal: false });
    onChange(`${draft}!`);

    escape();
    await settleFrame();

    expect(draft.endsWith('!')).toBe(true);
    expect(draft).toContain(OUTRO);
  });

  it('puts the old text back and reports the error without opening the chat', async () => {
    const reportError = vi.fn(async () => undefined);
    store.setState({ reportError });
    const element = mountField({ kind: 'ask' });
    placeCaret({ element, value: `${INTRO}${OUTRO}`, at: INTRO.length });
    await startHold();
    await hear({ text: 'controlla il ledger-core adesso', isFinal: false });

    await hear({ text: '', isFinal: true, error: 'The mic stopped' });

    expect(draft).toBe(`${INTRO}${OUTRO}`);
    expect(store.getState().voiceDictation).toBeNull();
    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Couldn't dictate", error: 'The mic stopped' }),
    );
    expect(store.getState().drawer).toBeNull();
  });

  it('writes nothing into another box when the session changes during the hold', async () => {
    const reportError = vi.fn(async () => undefined);
    store.setState({ reportError });
    const element = mountField({ kind: 'message' });
    placeCaret({ element, value: INTRO, at: INTRO.length });
    await startHold();
    await hear({ text: 'aggiungi un test per payments-api poi', isFinal: false });
    const written = draft;

    isSwitched = true;
    act(() => rerender());
    release();
    await waitFor(() => expect(callsTo({ command: 'voice_capture_stop' })).toHaveLength(1));
    await hear({ text: 'aggiungi un test per payments-api poi fai il deploy', isFinal: true });

    expect(otherDraft).toBe('');
    expect(draft).toBe(written);
    expect(sent).toEqual([]);
    expect(store.getState().voiceDictation).toBeNull();
    expect(reportError).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Couldn't dictate", error: DICTATION_CLOSED_ERROR }),
    );
    expect(store.getState().drawer).toBeNull();
  });

  it('marks the focused field as listening only while the hold runs', async () => {
    const element = mountField({ kind: 'message' });
    placeCaret({ element, value: '', at: 0 });
    expect(element.hasAttribute('data-dictating')).toBe(false);
    await startHold();
    expect(element.hasAttribute('data-dictating')).toBe(true);
    escape();
    await settleFrame();
    expect(element.hasAttribute('data-dictating')).toBe(false);
  });

  it('leaves the field alone when nothing was heard', async () => {
    const element = mountField({ kind: 'message' });
    placeCaret({ element, value: 'ledger-core', at: 11 });
    await startHold();
    release();
    await hear({ text: '   ', isFinal: true });

    expect(draft).toBe('ledger-core');
    expect(store.getState().voiceDictation).toBeNull();
    expect(store.getState().voiceHeard).toBeNull();
  });

  it('runs a command when the hold starts outside any field', async () => {
    mountField({ kind: 'message' });
    act(() => screen.getByRole('button', { name: 'Outside' }).focus());

    await startHold();

    expect(store.getState().voiceDictation).toBeNull();
    expect(store.getState().voiceHeard?.verdict).toBe('listening');
    expect(document.querySelector('[data-voice-pill]')).toBeNull();
    expect(document.querySelector('[data-voice-announce]')?.textContent).toBe('Listening');
  });

  it('runs a command from a field that is not a dictation target', async () => {
    mountField({ kind: 'message' });
    const plain = document.createElement('input');
    document.body.append(plain);
    act(() => plain.focus());

    await startHold();

    expect(store.getState().voiceDictation).toBeNull();
    expect(store.getState().voiceHeard?.verdict).toBe('listening');
    plain.remove();
  });
});

describe('the dictation targets', () => {
  it('has one distinct name per target and each one is used by a field', () => {
    const names = Object.values(DICTATION_TARGETS);
    expect(new Set(names).size).toBe(names.length);
    const sources = Object.values(
      import.meta.glob<string>(['../../**/*.tsx', '!../../**/*.test.tsx'], {
        query: '?raw',
        import: 'default',
        eager: true,
      }),
    );
    for (const key of Object.keys(DICTATION_TARGETS)) {
      expect(sources.some((source) => source.includes(`DICTATION_TARGETS.${key}`))).toBe(true);
    }
  });
});
