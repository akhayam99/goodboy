// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../shared/platform', () => ({ currentPlatform: () => 'darwin' }));

import { useState } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Button, Input, SearchField, Textarea } from '@goodboy/ui';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../store/storyHarness';
import { aSession } from '@goodboy/types/testing';
import { finishedDictations } from '../../shared/dictation/finishedDictations';

import { DICTATION_CHANGED_ERROR } from './dictationChangedError';
import { DICTATION_CLOSED_ERROR } from './dictationClosedError';
import { dictateInto } from './testing/dictateInto';

type Kind = 'input' | 'search' | 'textarea';

type FormProps = {
  readonly kind: Kind;
  readonly initial?: string;
  readonly maxLength?: number;
  readonly isReadOnly?: boolean;
};

let store: StoryStore;
const sent = vi.fn<(text: string) => void>();
const left = vi.fn();
const reportError = vi.fn(async () => undefined);

const Form = ({ kind, initial = '', maxLength, isReadOnly = false }: FormProps) => {
  const [text, setText] = useState(initial);
  const send = (): void => {
    sent(text);
    setText('');
  };
  const shared = {
    'aria-label': 'Note for Harborline',
    value: text,
    readOnly: isReadOnly,
    ...(maxLength === undefined ? {} : { maxLength }),
  };
  return (
    <div>
      {kind === 'input' && (
        <Input
          {...shared}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              send();
            }
          }}
        />
      )}
      {kind === 'search' && (
        <SearchField value={text} onChange={setText} ariaLabel="Note for Harborline" />
      )}
      {kind === 'textarea' && (
        <Textarea {...shared} onChange={(event) => setText(event.target.value)} />
      )}
      <output>{text}</output>
      <Button variant="ghost" onClick={left}>
        Back
      </Button>
      <Button onClick={send}>Send</Button>
    </div>
  );
};

type AtParams = {
  readonly start: number;
  readonly end?: number;
};

const fieldAt = ({ start, end = start }: AtParams): HTMLInputElement | HTMLTextAreaElement => {
  const element = screen.getByLabelText('Note for Harborline');
  if (!(element instanceof HTMLInputElement) && !(element instanceof HTMLTextAreaElement)) {
    throw new Error('no text field');
  }
  act(() => {
    element.focus();
    element.setSelectionRange(start, end);
  });
  return element;
};

const shown = (): string => document.querySelector('output')?.textContent ?? '';

const frame = (): Promise<void> =>
  act(async () => {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  });

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  finishedDictations.clear();
  sent.mockReset();
  left.mockReset();
  reportError.mockClear();
  store.setState({ reportError });
});

afterEach(() => {
  cleanup();
});

describe('dictating into any text field', () => {
  it.each(['input', 'search', 'textarea'] as const)(
    'writes in a plain %s, tells React and leaves the caret after the words',
    async (kind) => {
      render(<Form kind={kind} initial="Ask  today" />);
      const element = fieldAt({ start: 4 });
      const { hear } = dictateInto({ element });
      expect(element.hasAttribute('data-dictating')).toBe(true);
      hear({ words: 'About Northwind' });
      hear({ words: 'About Northwind and the export', isFinal: true });
      await frame();

      expect(shown()).toBe('Ask about Northwind and the export today');
      expect(element.value).toBe(shown());
      expect(element.selectionStart).toBe('Ask about Northwind and the export'.length);
      expect(document.activeElement).toBe(element);
      expect(element.hasAttribute('data-dictating')).toBe(false);
      expect(store.getState().voiceDictation).toBeNull();
    },
  );

  it('replaces the selected text, and one undo gives it back selected', async () => {
    render(<Form kind="input" initial="Ask ledger-core today" />);
    const element = fieldAt({ start: 4, end: 15 });
    const { hear } = dictateInto({ element });
    hear({ words: 'payments-api', isFinal: true });
    expect(shown()).toBe('Ask payments-api today');

    fireEvent.keyDown(element, { key: 'z', metaKey: true });
    await frame();
    expect(shown()).toBe('Ask ledger-core today');
    expect([element.selectionStart, element.selectionEnd]).toEqual([4, 15]);
  });

  it('undoes two holds one at a time, and leaves the undo of typed text to the field', () => {
    render(<Form kind="textarea" />);
    const element = fieldAt({ start: 0 });
    dictateInto({ element }).hear({ words: 'Open the diff.', isFinal: true });
    act(() => element.setSelectionRange(14, 14));
    dictateInto({ element }).hear({ words: 'Then merge.', isFinal: true });
    expect(shown()).toBe('Open the diff. Then merge.');

    fireEvent.input(element, { target: { value: 'Open the diff. Then merge. Now' } });
    expect(fireEvent.keyDown(element, { key: 'z', metaKey: true })).toBe(true);
    fireEvent.input(element, { target: { value: 'Open the diff. Then merge.' } });
    expect(fireEvent.keyDown(element, { key: 'z', metaKey: true })).toBe(false);
    expect(shown()).toBe('Open the diff.');
    fireEvent.keyDown(element, { key: 'z', metaKey: true });
    expect(shown()).toBe('');
  });

  it('undoes nothing once the same field stands for another page', () => {
    render(<Form kind="textarea" />);
    const element = fieldAt({ start: 0 });
    dictateInto({ element }).hear({ words: 'Open the diff.', isFinal: true });
    const session = aSession({ goal: 'Fix the export' });
    act(() => store.setState({ sessions: [session], currentSessionId: session.id }));
    expect(fireEvent.keyDown(element, { key: 'z', metaKey: true })).toBe(true);
    expect(shown()).toBe('Open the diff.');
  });

  it('writes in an editable text and turns a new line into a space only in one line fields', () => {
    const editable = document.createElement('div');
    editable.setAttribute('contenteditable', 'true');
    editable.setAttribute('aria-label', 'Rich note');
    editable.tabIndex = 0;
    editable.textContent = 'Ask Northwind';
    document.body.append(editable);
    editable.focus();
    dictateInto({ element: editable }).hear({ words: 'about a capo grazie', isFinal: true });
    expect(editable.textContent).toBe('Ask Northwind about\ngrazie');
    editable.remove();

    render(<Form kind="input" />);
    dictateInto({ element: fieldAt({ start: 0 }) }).hear({
      words: 'ledger-core a capo grazie',
      isFinal: true,
    });
    expect(shown()).toBe('ledger-core grazie');
  });

  it('goes on in a field that cleans its own text', () => {
    const Cleaning = () => {
      const [text, setText] = useState('Ask');
      return (
        <Textarea
          aria-label="Note for Harborline"
          value={text}
          onChange={(event) => setText(event.target.value.replace(/\n+/g, ' '))}
        />
      );
    };
    render(<Cleaning />);
    const element = fieldAt({ start: 3 });
    const { hear } = dictateInto({ element });
    hear({ words: 'about the export a capo then' });
    hear({ words: 'about the export a capo then merge', isFinal: true });
    expect(element.value).toBe('Ask about the export then merge');
    expect(reportError).not.toHaveBeenCalled();
  });

  it('never passes the longest text the field takes', () => {
    render(<Form kind="input" initial="Ask" maxLength={12} />);
    dictateInto({ element: fieldAt({ start: 3 }) }).hear({
      words: 'about the export',
      isFinal: true,
    });
    expect(shown()).toBe('Ask about');
  });
});

describe('a field that changes while words arrive', () => {
  it('keeps what the person types before, after and inside the words', () => {
    render(<Form kind="textarea" initial="Ask today" />);
    const element = fieldAt({ start: 3 });
    const { hear } = dictateInto({ element });
    hear({ words: 'about the' });
    expect(shown()).toBe('Ask about the today');
    fireEvent.input(element, { target: { value: 'Ask about the today!' } });
    hear({ words: 'about the export' });
    expect(shown()).toBe('Ask about the export today!');
    fireEvent.input(element, { target: { value: 'Please ask about the export today!' } });
    hear({ words: 'about the export of' });
    expect(shown()).toBe('Please ask about the export of today!');
    fireEvent.input(element, { target: { value: 'Please ask about THE export of today!' } });
    hear({ words: 'about the export of Northwind', isFinal: true });
    expect(shown()).toBe('Please ask about THE export of Northwind today!');
  });

  it('leaves the caret where the person put it', async () => {
    render(<Form kind="textarea" initial="Ask today" />);
    const element = fieldAt({ start: 3 });
    const { hear } = dictateInto({ element });
    hear({ words: 'about' });
    await frame();
    act(() => element.setSelectionRange(1, 1));
    hear({ words: 'about the export', isFinal: true });
    await frame();
    expect(element.selectionStart).toBe(1);
  });

  it('leaves the caret at the end of the text when the person put it there', async () => {
    render(<Form kind="input" initial="Ask today" />);
    const element = fieldAt({ start: 3 });
    const { hear } = dictateInto({ element });
    hear({ words: 'about' });
    await frame();
    act(() => element.setSelectionRange(element.value.length, element.value.length));
    hear({ words: 'about the export', isFinal: true });
    await frame();
    expect(shown()).toBe('Ask about the export today');
    expect(element.selectionStart).toBe(shown().length);
  });

  it('writes after a composed letter is finished, never over it', async () => {
    render(<Form kind="textarea" />);
    const element = fieldAt({ start: 0 });
    const { hear } = dictateInto({ element });
    fireEvent.compositionStart(element);
    hear({ words: 'Open' });
    hear({ words: 'Open the diff', isFinal: true });
    expect(shown()).toBe('');
    fireEvent.input(element, { target: { value: 'é' } });
    fireEvent.compositionEnd(element);
    await waitFor(() => expect(shown()).toBe('é open the diff'));
    expect(store.getState().voiceDictation).toBeNull();
  });

  it('writes nothing when the text was swapped, the field closed or the session changed', () => {
    const view = render(<Form kind="input" />);
    const swapped = dictateInto({ element: fieldAt({ start: 0 }) });
    view.rerender(<Form key="other" kind="input" initial="Other" />);
    swapped.hear({ words: 'Open the diff', isFinal: true });
    expect(shown()).toBe('Other');
    expect(reportError).toHaveBeenLastCalledWith(
      expect.objectContaining({ error: DICTATION_CLOSED_ERROR }),
    );

    const session = aSession({ goal: 'Fix the export' });
    const moved = dictateInto({ element: fieldAt({ start: 0 }) });
    act(() => store.setState({ sessions: [session], currentSessionId: session.id }));
    moved.hear({ words: 'Open the diff', isFinal: true });
    expect(shown()).toBe('Other');

    const locked = dictateInto({ element: fieldAt({ start: 0 }) });
    view.rerender(<Form key="other" kind="input" isReadOnly />);
    locked.hear({ words: 'Open the diff', isFinal: true });
    expect(shown()).toBe('Other');
    expect(reportError).toHaveBeenCalledTimes(3);
    expect(sent).not.toHaveBeenCalled();
  });

  it('leaves a text that something else rewrote, and says that the text changed', () => {
    const Rewritten = ({ draft }: { readonly draft: string }) => (
      <Textarea aria-label="Note for Harborline" value={draft} onChange={() => undefined} />
    );
    const view = render(<Rewritten draft="Ask" />);
    const { hear } = dictateInto({ element: fieldAt({ start: 3 }) });
    view.rerender(<Rewritten draft="A draft from the agent" />);
    hear({ words: 'about the export', isFinal: true });
    expect(fieldAt({ start: 0 }).value).toBe('A draft from the agent');
    expect(reportError).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ error: DICTATION_CHANGED_ERROR }),
    );
  });

  it('keeps the text it had when the words fail', () => {
    render(<Form kind="input" initial="Ask" />);
    const { hear } = dictateInto({ element: fieldAt({ start: 0, end: 3 }) });
    hear({ words: 'Open' });
    expect(shown()).toBe('Open');
    hear({ words: '', isFinal: true, error: 'The mic stopped' });
    expect(shown()).toBe('Ask');
  });
});

describe('two holds in a row', () => {
  it('writes both phrases, each in its own place, in any order they end', () => {
    render(<Form kind="textarea" />);
    const element = fieldAt({ start: 0 });
    const first = dictateInto({ element });
    first.hear({ words: 'Open the' });
    act(() => element.setSelectionRange(8, 8));
    const second = dictateInto({ element });
    second.hear({ words: 'then' });
    expect(shown()).toBe('Open the then');
    first.hear({ words: 'Open the diff', isFinal: true });
    expect(shown()).toBe('Open the diff then');
    second.hear({ words: 'then merge', isFinal: true });
    expect(shown()).toBe('Open the diff then merge');
    expect(reportError).not.toHaveBeenCalled();
  });

  it('keeps the order they were said in when the second ends first', () => {
    render(<Form kind="textarea" />);
    const element = fieldAt({ start: 0 });
    const first = dictateInto({ element });
    const second = dictateInto({ element });
    second.hear({ words: 'Then merge.', isFinal: true });
    first.hear({ words: 'Open the diff.', isFinal: true });
    expect(shown()).toBe('Open the diff. Then merge.');
    expect(reportError).not.toHaveBeenCalled();
  });

  it('keeps both phrases and what the person types while both are open', () => {
    render(<Form kind="textarea" />);
    const element = fieldAt({ start: 0 });
    const first = dictateInto({ element });
    first.hear({ words: 'Open the' });
    act(() => element.setSelectionRange(8, 8));
    const second = dictateInto({ element });
    fireEvent.input(element, { target: { value: 'Please Open the' } });
    first.hear({ words: 'Open the diff', isFinal: true });
    second.hear({ words: 'then merge', isFinal: true });
    expect(shown()).toBe('Please open the diff then merge');
    expect(reportError).not.toHaveBeenCalled();
  });

  it('never writes the late words of a dropped phrase in the next hold', () => {
    render(<Form kind="input" />);
    const element = fieldAt({ start: 0 });
    const first = dictateInto({ element });
    first.hear({ words: '', isFinal: true, error: 'The mic stopped' });
    const second = dictateInto({ element });
    first.hear({ words: 'Late words', isFinal: true });
    second.hear({ words: 'Open the diff', isFinal: true });
    expect(shown()).toBe('Open the diff');
  });
});

describe('sending while words are still due', () => {
  it('sends the whole text on Enter and on the button, once', async () => {
    render(<Form kind="input" />);
    const element = fieldAt({ start: 0 });
    const byKey = dictateInto({ element });
    byKey.hear({ words: 'Open the' });
    fireEvent.keyDown(element, { key: 'Enter' });
    fireEvent.keyDown(element, { key: 'Enter' });
    expect(sent).not.toHaveBeenCalled();
    byKey.hear({ words: 'Open the diff', isFinal: true });
    await waitFor(() => expect(sent.mock.calls).toEqual([['Open the diff']]));

    const byButton = dictateInto({ element });
    byButton.hear({ words: 'Then' });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(sent).toHaveBeenCalledTimes(1);
    byButton.hear({ words: 'Then merge', isFinal: true });
    await waitFor(() => expect(sent.mock.calls).toEqual([['Open the diff'], ['Then merge']]));
  });

  it('lets a button that sends nothing act at once', () => {
    render(<Form kind="input" />);
    const element = fieldAt({ start: 0 });
    const { hear } = dictateInto({ element });
    hear({ words: 'Open the' });
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(left).toHaveBeenCalledTimes(1);
    expect(store.getState().voiceDictation).not.toBeNull();
  });

  it('keeps the new line of an Enter in a text of many lines', async () => {
    render(<Form kind="textarea" />);
    const element = fieldAt({ start: 0 });
    const { hear } = dictateInto({ element });
    hear({ words: 'Open' });
    fireEvent.keyDown(element, { key: 'Enter' });
    hear({ words: 'Open the diff', isFinal: true });
    await waitFor(() => expect(shown()).toBe('Open the diff\n'));
  });

  it('sends nothing and keeps the text when the words fail', async () => {
    render(<Form kind="input" />);
    const element = fieldAt({ start: 0 });
    const { hear } = dictateInto({ element });
    hear({ words: 'Open the' });
    fireEvent.keyDown(element, { key: 'Enter' });
    hear({ words: '', isFinal: true, error: 'The mic stopped' });
    await frame();
    expect(sent).not.toHaveBeenCalled();
    expect(shown()).toBe('Open the');
    expect(reportError).toHaveBeenCalledTimes(1);
  });
});

describe('what is known of a finished dictation', () => {
  it('has the field, the words as heard, the words as written and where they are', () => {
    render(<Form kind="textarea" initial="Ask" />);
    const element = fieldAt({ start: 3 });
    dictateInto({ element }).hear({ words: 'About the export punto', isFinal: true });

    const [finished, ...others] = finishedDictations.list();
    expect(others).toEqual([]);
    expect(finished).toMatchObject({
      name: 'Note for Harborline',
      heard: 'About the export punto',
      written: ' about the export.',
      span: { start: 3, end: 21 },
    });
    expect(finished?.element.deref()).toBe(element);
  });
});
