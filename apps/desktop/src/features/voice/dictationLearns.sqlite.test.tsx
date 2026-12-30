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

import { useState } from 'react';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Button, Input, Textarea } from '@goodboy/ui';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  injectDbFault,
  openStorySqlite,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import { useAnnouncementStore } from '../../shared/lib/announcer';
import { WordHint } from './components/WordHint';
import { dictationCaretPort } from './dictationCaretPort';
import { dictateInto } from './testing/dictateInto';
import { vocabularyOf } from './vocabularyOf';

type Kind = 'input' | 'textarea';

type FormProps = {
  readonly kind: Kind;
};

type ReplaceParams = {
  readonly from: string;
  readonly to: string;
};

type SayParams = {
  readonly words: string;
};

let store: StoryStore;
let fillFromElsewhere: (text: string) => void = () => undefined;

const Form = ({ kind }: FormProps) => {
  const [text, setText] = useState('');
  fillFromElsewhere = setText;
  const shared = { 'aria-label': 'Note for Acme', value: text };
  return (
    <div>
      {kind === 'input' ? (
        <Input {...shared} onChange={(event) => setText(event.target.value)} />
      ) : (
        <Textarea {...shared} onChange={(event) => setText(event.target.value)} />
      )}
      <Button onMouseDown={(event) => event.preventDefault()} onClick={() => setText('')}>
        Send
      </Button>
      <Button>Elsewhere</Button>
    </div>
  );
};

const fieldOf = (): HTMLInputElement | HTMLTextAreaElement => {
  const element = screen.getByLabelText('Note for Acme');
  if (!(element instanceof HTMLInputElement) && !(element instanceof HTMLTextAreaElement)) {
    throw new Error('no text field');
  }
  return element;
};

const say = ({ words }: SayParams): void => {
  const field = fieldOf();
  act(() => {
    field.focus();
    field.setSelectionRange(field.value.length, field.value.length);
  });
  dictateInto({ element: field }).hear({ words, isFinal: true });
};

const caretSettled = (): Promise<void> =>
  waitFor(() => expect(dictationCaretPort.pending).toBeNull());

const replace = async ({ from, to }: ReplaceParams): Promise<void> => {
  await caretSettled();
  const field = fieldOf();
  const start = field.value.indexOf(from);
  await userEvent.type(field, to, {
    initialSelectionStart: start,
    initialSelectionEnd: start + from.length,
    skipClick: true,
  });
};

const leaveField = (): Promise<void> => userEvent.click(screen.getByText('Elsewhere'));

const clearField = (): void => act(() => fillFromElsewhere(''));

const listed = (): ReadonlyArray<string> => store.getState().voiceWords.map(({ word }) => word);

const hintButton = (): HTMLElement | null => screen.queryByText('Add word');

const seenOnce = async (): Promise<void> => {
  await waitFor(() => expect(store.getState().voiceWordHint).not.toBeNull());
};

const settled = async (): Promise<void> => {
  await act(() => store.getState().loadVoiceWords());
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe.each(['input', 'textarea'] as const)('a word corrected in the %s', (kind) => {
  it('is learned at the second correction, sent to the engine and mended from then on', async () => {
    render(<Form kind={kind} />);
    say({ words: 'We ship to Harbour line on Monday' });
    await replace({ from: 'Harbour line', to: 'Harborline' });
    await leaveField();
    await seenOnce();
    expect(listed()).toEqual([]);
    expect(vocabularyOf({ state: store.getState() })).not.toContain('Harborline');

    clearField();
    say({ words: 'Ask Harbor line about it' });
    expect(fieldOf().value).toBe('Ask Harbor line about it');
    await replace({ from: 'Harbor line', to: 'Harborline' });
    await leaveField();
    await waitFor(() => expect(listed()).toEqual(['Harborline']));
    expect(store.getState().voiceWords[0]?.isLearned).toBe(true);
    expect(vocabularyOf({ state: store.getState() })).toContain('Harborline');

    clearField();
    say({ words: 'Then harbour line called' });
    expect(fieldOf().value).toMatch(/^Then Harborline called/);
  });
});

describe('when the corrections are read', () => {
  it('reads them after a click on Send that keeps the focus in the field', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Form kind="textarea" />);
    say({ words: 'Please open ledger core today' });
    const field = fieldOf();
    await user.type(field, 'ledger-core', {
      initialSelectionStart: 12,
      initialSelectionEnd: 23,
      skipClick: true,
    });
    await user.click(screen.getByText('Send'));
    expect(field.value).toBe('');
    act(() => void vi.advanceTimersByTime(500));
    await seenOnce();
    expect(store.getState().voiceWordHint?.word).toBe('ledger-core');
  });

  it('reads them as they were a moment before the field leaves the screen', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const { unmount } = render(<Form kind="textarea" />);
    say({ words: 'Please open ledger core today' });
    await user.type(fieldOf(), 'ledger-core', {
      initialSelectionStart: 12,
      initialSelectionEnd: 23,
      skipClick: true,
    });
    unmount();
    act(() => void vi.advanceTimersByTime(500));
    await seenOnce();
  });

  it('reads them when the next dictation begins in the same field', async () => {
    render(<Form kind="textarea" />);
    say({ words: 'Please open ledger core today.' });
    await replace({ from: 'ledger core', to: 'ledger-core' });
    expect(store.getState().voiceWordHint).toBeNull();
    say({ words: 'Then call me' });
    await seenOnce();
  });

  it('counts a word once for each dictation, however often the field is left', async () => {
    render(<Form kind="textarea" />);
    say({ words: 'Please open ledger core today' });
    await replace({ from: 'ledger core', to: 'ledger-core' });
    await leaveField();
    await seenOnce();
    await userEvent.type(fieldOf(), ' or tomorrow');
    await leaveField();
    await settled();
    expect(listed()).toEqual([]);
  });

  it('takes no text that came from elsewhere for a correction', async () => {
    render(<Form kind="textarea" />);
    say({ words: 'Please open ledger core today' });
    act(() => fillFromElsewhere('Please open ledger-core today'));
    await userEvent.type(fieldOf(), ' or tomorrow');
    await leaveField();
    await settled();
    expect(store.getState().voiceWordHint).toBeNull();
    expect(listed()).toEqual([]);
  });

  it('takes no word said again over the old one for a correction', async () => {
    render(<Form kind="textarea" />);
    say({ words: 'Please open ledger core today' });
    const field = fieldOf();
    await caretSettled();
    act(() => field.setSelectionRange(12, 23));
    dictateInto({ element: field }).hear({ words: 'ledger-core', isFinal: true });
    expect(field.value).toBe('Please open ledger-core today');
    await leaveField();
    await settled();
    expect(store.getState().voiceWordHint).toBeNull();
  });

  it('counts one correction of a phrase that was said again over the old one', async () => {
    render(<Form kind="textarea" />);
    say({ words: 'Please open ledger core today' });
    const field = fieldOf();
    await caretSettled();
    act(() => field.setSelectionRange(0, field.value.length));
    dictateInto({ element: field }).hear({
      words: 'Please open ledger core today',
      isFinal: true,
    });
    await replace({ from: 'ledger core', to: 'ledger-core' });
    await leaveField();
    await seenOnce();
    await settled();
    expect(listed()).toEqual([]);
  });

  it('takes no spoken word for a correction when the person types later', async () => {
    render(<Form kind="textarea" />);
    say({ words: 'Please open ledger core today' });
    const field = fieldOf();
    await caretSettled();
    act(() => field.setSelectionRange(12, 23));
    dictateInto({ element: field }).hear({ words: 'ledger-core', isFinal: true });
    await caretSettled();
    await userEvent.type(field, ' or tomorrow');
    await leaveField();
    await settled();
    expect(store.getState().voiceWordHint).toBeNull();
  });

  it('counts a correction again at the next edit when it could not be saved', async () => {
    render(<Form kind="textarea" />);
    say({ words: 'Please open ledger core today' });
    await replace({ from: 'ledger core', to: 'ledger-core' });
    injectDbFault({ match: /settings/ });
    await leaveField();
    await settled();
    expect(store.getState().voiceWordHint).toBeNull();
    await userEvent.type(fieldOf(), ' or tomorrow');
    await leaveField();
    await seenOnce();
    expect(store.getState().voiceWordHint?.word).toBe('ledger-core');
  });

  it('learns nothing when the correction is taken back, or the text is sent as it was', async () => {
    render(<Form kind="textarea" />);
    say({ words: 'Please open ledger core today' });
    await replace({ from: 'ledger core', to: 'ledger-core' });
    await replace({ from: 'ledger-core', to: 'ledger core' });
    await leaveField();
    clearField();
    say({ words: 'Please open notify relay today' });
    await leaveField();
    await settled();
    expect(store.getState().voiceWordHint).toBeNull();
  });

  it('learns nothing from a mail', async () => {
    store.setState({ appStudio: { kind: 'mail' } });
    render(<Form kind="textarea" />);
    say({ words: 'Please open ledger core today' });
    await replace({ from: 'ledger core', to: 'ledger-core' });
    await leaveField();
    await settled();
    expect(store.getState().voiceWordHint).toBeNull();
  });
});

describe('the hint to remember a word', () => {
  const correctOnce = async (): Promise<void> => {
    say({ words: 'Please open ledger core today' });
    await replace({ from: 'ledger core', to: 'ledger-core' });
    await leaveField();
  };

  it('adds the word with one press, says so politely and never takes the focus', async () => {
    render(
      <>
        <Form kind="textarea" />
        <WordHint />
      </>,
    );
    await correctOnce();
    await screen.findByText('Remember ledger-core?');
    expect(useAnnouncementStore.getState().message).toBe('Remember ledger-core?');
    expect(document.activeElement).toBe(screen.getByText('Elsewhere'));

    await userEvent.click(screen.getByText('Add word'));
    await waitFor(() => expect(listed()).toEqual(['ledger-core']));
    expect(hintButton()).toBeNull();
    expect(document.activeElement).toBe(screen.getByText('Elsewhere'));
    expect(useAnnouncementStore.getState().message).toBe('ledger-core added');
  });

  it('goes by itself and stays while the pointer is on it', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    render(<Form kind="textarea" />);
    act(() => {
      store.setState({ voiceWordHint: { word: 'ledger-core', field: new WeakRef(fieldOf()) } });
    });
    render(<WordHint />);
    act(() => void vi.advanceTimersByTime(7_000));
    expect(hintButton()).not.toBeNull();
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.hover(screen.getByText('Remember ledger-core?'));
    act(() => void vi.advanceTimersByTime(20_000));
    expect(hintButton()).not.toBeNull();
    await user.unhover(screen.getByText('Remember ledger-core?'));
    act(() => void vi.advanceTimersByTime(8_000));
    expect(hintButton()).toBeNull();
  });

  it('is not shown for a word that was removed, nor again for a word seen before', async () => {
    render(
      <>
        <Form kind="textarea" />
        <WordHint />
      </>,
    );
    await store.getState().addVoiceWord({ word: 'ledger-core' });
    await store.getState().removeVoiceWord({ word: 'ledger-core' });
    await correctOnce();
    await settled();
    expect(hintButton()).toBeNull();
    expect(listed()).toEqual([]);

    clearField();
    say({ words: 'Please open notify relay today' });
    await replace({ from: 'notify relay', to: 'notify-relay' });
    await leaveField();
    await screen.findByText('Remember notify-relay?');
    act(() => store.getState().hideVoiceWordHint());
    clearField();
    say({ words: 'Then restart notify relay again' });
    await replace({ from: 'notify relay', to: 'notify-relay' });
    await leaveField();
    await waitFor(() => expect(listed()).toEqual(['notify-relay']));
    expect(hintButton()).toBeNull();
  });

  it('goes when the page changes', async () => {
    render(
      <>
        <Form kind="textarea" />
        <WordHint />
      </>,
    );
    await correctOnce();
    await screen.findByText('Remember ledger-core?');
    act(() => store.setState({ appStudio: { kind: 'mail' } }));
    expect(hintButton()).toBeNull();
    expect(store.getState().voiceWordHint).toBeNull();
  });
});
