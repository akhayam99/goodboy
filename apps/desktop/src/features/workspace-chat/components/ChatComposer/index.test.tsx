// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { WorkspaceId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { SETTING_CHAT_IMAGES } from '../../../settings/settings';
import { dictateInto } from '../../../voice/testing/dictateInto';
import { ChatComposer, type ChatComposerMessage } from '.';

const WORKSPACE_ID = 'ws-harborline' as WorkspaceId;

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

type MountParams = {
  readonly isStreaming?: boolean;
  readonly isSent?: boolean;
};

const mount = ({ isStreaming = false, isSent = true }: MountParams = {}) => {
  const sent: string[] = [];
  const messages: ChatComposerMessage[] = [];
  const stops: number[] = [];
  render(
    <ChatComposer
      workspaceId={WORKSPACE_ID}
      chatId={null}
      placeholder="Ask about Harborline, read-only"
      routing={{ provider: 'anthropic', model: 'sonnet-5.5', effort: null }}
      isStreaming={isStreaming}
      isStopping={false}
      onSend={async (message) => {
        sent.push(message.text);
        messages.push(message);
        return isSent;
      }}
      onStop={() => stops.push(1)}
      onRouting={() => undefined}
    />,
  );
  return { sent, stops, messages };
};

const png = (name: string) =>
  new File([new Uint8Array([137, 80, 78, 71])], name, { type: 'image/png' });

const paste = (files: ReadonlyArray<File>) =>
  act(async () => {
    fireEvent.paste(field(), { clipboardData: { files } });
  });

const field = () => screen.getByRole('textbox', { name: 'Message' });

describe('ChatComposer', () => {
  it('is a message field: Shift+Enter adds a line, Enter sends the trimmed text', () => {
    const { sent } = mount();
    expect(field().getAttribute('data-prompt-kind')).toBe('message');

    fireEvent.change(field(), {
      target: { value: '  Why did retries double?\nIn payments-api  ' },
    });
    expect(fireEvent.keyDown(field(), { key: 'Enter', shiftKey: true })).toBe(true);
    expect(sent).toEqual([]);

    expect(fireEvent.keyDown(field(), { key: 'Enter' })).toBe(false);
    expect(sent).toEqual(['Why did retries double?\nIn payments-api']);
    expect(field()).toHaveProperty('value', '');
  });

  it('keeps Send off on an empty field and sends nothing on Enter', () => {
    const { sent } = mount();
    expect(screen.getByRole('button', { name: 'Send' }).hasAttribute('disabled')).toBe(true);
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(sent).toEqual([]);
  });

  it('offers Stop and no Send while the answer streams with nothing typed', () => {
    const { stops } = mount({ isStreaming: true });
    expect(screen.queryByRole('button', { name: 'Send' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect(stops).toEqual([1]);
  });

  it('sends what you typed while the answer streams, so the room can queue it', () => {
    const { sent } = mount({ isStreaming: true });
    fireEvent.change(field(), { target: { value: 'and notify-relay?' } });
    screen.getByRole('button', { name: 'Send' });
    screen.getByRole('button', { name: 'Stop' });
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(sent).toEqual(['and notify-relay?']);
  });

  it('turns a pasted image into a chip and sends it, even with no text', async () => {
    const { messages } = mount();
    await paste([png('acme-trace.png')]);
    expect(await screen.findByRole('button', { name: 'Remove acme-trace.png' })).toBeDefined();
    expect(screen.getByText('1 of 10 images').textContent).toBe('1 of 10 images');
    expect(screen.getByRole('button', { name: 'Send' }).hasAttribute('disabled')).toBe(false);

    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(messages.map((message) => message.text)).toEqual(['']);
    expect(messages[0]?.attachments.map((image) => image.fileName)).toEqual(['acme-trace.png']);
    expect(screen.queryByRole('button', { name: 'Remove acme-trace.png' })).toBeNull();
  });

  it('takes only images Chat can read', async () => {
    mount();
    expect(screen.getByLabelText('Choose images to attach').getAttribute('accept')).toBe(
      'image/png,image/jpeg,image/gif,image/webp',
    );
    await paste([new File(['%PDF'], 'runbook.pdf', { type: 'application/pdf' })]);
    expect(screen.queryByRole('button', { name: 'Remove runbook.pdf' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Send' }).hasAttribute('disabled')).toBe(true);
  });

  it('puts the text and the images back when the send fails', async () => {
    mount({ isSent: false });
    fireEvent.change(field(), { target: { value: 'Same 502 on Acme sandbox.' } });
    await paste([png('acme-trace.png')]);
    await screen.findByRole('button', { name: 'Remove acme-trace.png' });
    fireEvent.keyDown(field(), { key: 'Enter' });
    await waitFor(() => expect(field()).toHaveProperty('value', 'Same 502 on Acme sandbox.'));
    screen.getByRole('button', { name: 'Remove acme-trace.png' });
    expect(screen.getByRole('alert').textContent).toBe(
      "Couldn't send the images. They're still attached.",
    );
  });

  it('takes no images when the chat images switch is off', async () => {
    useAppStore.setState({ settings: { [SETTING_CHAT_IMAGES]: 'false' } });
    mount();
    expect(screen.queryByRole('button', { name: 'Attach images' })).toBeNull();
    await paste([png('acme-trace.png')]);
    expect(screen.queryByRole('button', { name: 'Remove acme-trace.png' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Send' }).hasAttribute('disabled')).toBe(true);
  });
});

describe('a message dictated and sent at once', () => {
  it('goes out once with its last words, by Enter and by Send', async () => {
    const { sent } = mount();
    const first = dictateInto({ element: field() });
    first.hear({ words: 'Which repo' });
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(sent).toEqual([]);
    first.hear({ words: 'Which repo owns the export', isFinal: true });
    await waitFor(() => expect(sent).toEqual(['Which repo owns the export']));

    const second = dictateInto({ element: field() });
    second.hear({ words: 'And who' });
    fireEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(sent).toHaveLength(1);
    second.hear({ words: 'And who wrote it', isFinal: true });
    await waitFor(() => expect(sent).toEqual(['Which repo owns the export', 'And who wrote it']));
  });
});
