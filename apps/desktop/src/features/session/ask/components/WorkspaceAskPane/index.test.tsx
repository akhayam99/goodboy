// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../store/storyHarness')).dbModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { brandId, type ChatId, type WorkspaceId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { WorkspaceAskPane } from '.';

const WS = brandId<WorkspaceId>({ value: 'ws-harborline' });
const CHAT = brandId<ChatId>({ value: 'chat-harborline' });

let store: StoryStore;
const createChat = vi.fn(async () => CHAT);
const sendChatMessage = vi.fn(async () => true);

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  createChat.mockClear();
  sendChatMessage.mockClear();
  store.setState({ createChat, sendChatMessage });
});

afterEach(cleanup);

const png = (name: string) =>
  new File([new Uint8Array([137, 80, 78, 71])], name, { type: 'image/png' });

const field = () => screen.getByRole('textbox', { name: 'Ask about the workspace' });

describe('Ask about the workspace', () => {
  it('takes an image and offers the chat model before it starts the chat', async () => {
    render(<WorkspaceAskPane workspaceId={WS} onClose={() => undefined} />);
    screen.getByRole('button', { name: /Model for this question/ });

    fireEvent.change(field(), { target: { value: 'What changed in payments-api?' } });
    await act(async () => {
      fireEvent.paste(field(), { clipboardData: { files: [png('acme-trace.png')] } });
    });
    await screen.findByRole('button', { name: 'Remove acme-trace.png' });
    fireEvent.keyDown(field(), { key: 'Enter' });

    await waitFor(() => expect(sendChatMessage).toHaveBeenCalledOnce());
    expect(createChat).toHaveBeenCalledWith(expect.objectContaining({ workspaceId: WS }));
    expect(sendChatMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        chatId: CHAT,
        content: 'What changed in payments-api?',
        attachments: [expect.objectContaining({ fileName: 'acme-trace.png' })],
      }),
    );
    await screen.findByText('Started in Chat. The answer is there.');
    expect(field()).toHaveProperty('value', '');
  });

  it('puts the question back when the chat cannot start', async () => {
    createChat.mockRejectedValueOnce(new Error('disk full'));
    store.setState({ reportError: vi.fn(async () => undefined) });
    render(<WorkspaceAskPane workspaceId={WS} onClose={() => undefined} />);

    fireEvent.change(field(), { target: { value: 'Why is notify-relay slow?' } });
    fireEvent.keyDown(field(), { key: 'Enter' });

    await waitFor(() => expect(field()).toHaveProperty('value', 'Why is notify-relay slow?'));
    expect(sendChatMessage).not.toHaveBeenCalled();
    expect(screen.queryByText('Started in Chat. The answer is there.')).toBeNull();
  });
});
