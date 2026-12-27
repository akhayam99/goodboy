// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { useState } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
} from '../../../../store/storyHarness';
import { PromptField } from '../../../../shared/components/PromptField';
import { DICTATION_TARGETS } from '../../../../shared/dictation/dictationTargets';
import { LAST_WORDS_MS } from '../../awaitLastWords';
import { dictateInto } from '../../testing/dictateInto';
import { useLastWords } from './index';

type BoxProps = {
  readonly label: string;
  readonly targetKey?: string;
};

const WAITING = 'Waiting for the last words';
const ASK = "The last words didn't come. Send it as it is?";

const sent = vi.fn<(text: string) => void>();
const outerKey = vi.fn();

const Box = ({ label, targetKey = 'agent-a' }: BoxProps) => {
  const [text, setText] = useState('');
  const lastWords = useLastWords<'send'>({ text, targetKey, onSend: () => sent(text) });
  const submit = (): void => lastWords.submit({ mode: 'send' });
  return (
    <>
      <PromptField
        kind="message"
        label={label}
        value={text}
        onChange={setText}
        onSubmit={submit}
        onKeyDown={(event) => outerKey(event.key)}
        dictationTarget={DICTATION_TARGETS.agentMessage}
        lastWords={lastWords}
      />
      <button type="button" onClick={submit}>{`Send ${label}`}</button>
    </>
  );
};

const boxOf = (label: string): HTMLTextAreaElement =>
  screen.getByRole<HTMLTextAreaElement>('textbox', { name: label });

const press = ({ label, key }: { readonly label: string; readonly key: string }): void => {
  fireEvent.keyDown(boxOf(label), { key });
};

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  sent.mockReset();
  outerKey.mockReset();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const cutShort = (): void => {
  const { hear } = dictateInto({ element: boxOf('Message') });
  hear({ words: 'Round each' });
  press({ label: 'Message', key: 'Enter' });
  act(() => void vi.advanceTimersByTime(LAST_WORDS_MS));
};

describe('a message sent while words still arrive', () => {
  it('goes out once, whole, after the last word', () => {
    render(<Box label="Message" />);
    const { hear } = dictateInto({ element: boxOf('Message') });
    hear({ words: 'Round each' });
    press({ label: 'Message', key: 'Enter' });
    press({ label: 'Message', key: 'Enter' });
    fireEvent.click(screen.getByRole('button', { name: 'Send Message' }));

    expect(sent).not.toHaveBeenCalled();
    expect(screen.getByText(WAITING).getAttribute('role')).toBe('status');
    hear({ words: 'Round each line, not the total', isFinal: true });
    expect(sent.mock.calls).toEqual([['Round each line, not the total']]);
    expect(screen.queryByText(WAITING)).toBeNull();
  });

  it('sends nothing when the last words never come, asks, and Enter sends it as it is', () => {
    render(<Box label="Message" />);
    cutShort();

    expect(sent).not.toHaveBeenCalled();
    screen.getByText(ASK);
    expect(boxOf('Message').value).toBe('Round each');
    press({ label: 'Message', key: 'Enter' });
    expect(sent.mock.calls).toEqual([['Round each']]);
    expect(screen.queryByText(ASK)).toBeNull();
  });

  it('stops asking when I change the text', () => {
    render(<Box label="Message" />);
    cutShort();
    fireEvent.change(boxOf('Message'), { target: { value: 'Round each line' } });

    expect(screen.queryByText(ASK)).toBeNull();
    press({ label: 'Message', key: 'Enter' });
    expect(sent.mock.calls).toEqual([['Round each line']]);
  });

  it('stops waiting on Esc, keeps the words that come, and Esc reaches nothing else', () => {
    render(<Box label="Message" />);
    const { hear } = dictateInto({ element: boxOf('Message') });
    hear({ words: 'Round each' });
    press({ label: 'Message', key: 'Enter' });
    outerKey.mockReset();
    press({ label: 'Message', key: 'Escape' });

    expect(outerKey).not.toHaveBeenCalled();
    expect(screen.queryByText(WAITING)).toBeNull();
    hear({ words: 'Round each line', isFinal: true });
    expect(boxOf('Message').value).toBe('Round each line');
    expect(sent).not.toHaveBeenCalled();
  });

  it('sends nothing to another agent when the box changes hands while it waits', () => {
    const view = render(<Box label="Message" />);
    const { hear } = dictateInto({ element: boxOf('Message') });
    hear({ words: 'Round each' });
    press({ label: 'Message', key: 'Enter' });
    view.rerender(<Box label="Message" targetKey="agent-b" />);
    hear({ words: 'Round each line', isFinal: true });

    expect(sent).not.toHaveBeenCalled();
  });

  it('says so when no word came at all, and sends at once with no dictation or one in another box', () => {
    render(
      <>
        <Box label="Message" />
        <Box label="Other" />
      </>,
    );
    dictateInto({ element: boxOf('Message') });
    press({ label: 'Message', key: 'Enter' });
    fireEvent.change(boxOf('Other'), { target: { value: 'Ship it' } });
    press({ label: 'Other', key: 'Enter' });
    expect(sent.mock.calls).toEqual([['Ship it']]);

    act(() => void vi.advanceTimersByTime(LAST_WORDS_MS));
    screen.getByText('No words arrived. Say it again, or type it.');
    expect(sent).toHaveBeenCalledTimes(1);
  });
});
