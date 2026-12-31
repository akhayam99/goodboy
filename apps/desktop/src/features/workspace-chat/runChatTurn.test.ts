// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { brandId, type ChatId, type ChatMessageId, type ProviderRunId } from '@goodboy/types';

type Envelope = {
  readonly runId: string;
  readonly type: 'line' | 'end' | 'error';
  readonly line?: string;
  readonly exit_code?: number | null;
  readonly stderr?: string;
  readonly message?: string;
};

const { listeners, invokeMock, unlistenMock, listenMock } = vi.hoisted(() => ({
  listeners: new Array<{ name: string; emit: (payload: Envelope) => void }>(),
  invokeMock: vi.fn(),
  unlistenMock: vi.fn(),
  listenMock: vi.fn(),
}));

vi.mock('@tauri-apps/api/core', () => ({ invoke: invokeMock }));

vi.mock('@tauri-apps/api/event', () => ({ listen: listenMock }));

import { runChatTurn, type ChatTurnRequest } from './runChatTurn';

const RUN = 'run-consent' as ProviderRunId;

const PARTIAL_RUN = brandId<ProviderRunId>({ value: 'run-partial' });

const request = (patch: Partial<ChatTurnRequest>): ChatTurnRequest => ({
  runId: RUN,
  chatId: 'chat-consent' as ChatId,
  provider: 'anthropic',
  model: 'claude-sonnet-5',
  workingDir: '/code/harborline',
  prompt: 'Where is the consent step defined?',
  systemPrompt: 'Answer from the Harborline code.',
  ...patch,
});

const emit = (payload: Envelope) => {
  for (const listener of listeners) {
    listener.emit(payload);
  }
};

const assistant = (content: ReadonlyArray<Record<string, unknown>>) =>
  JSON.stringify({ type: 'assistant', message: { content } });

listenMock.mockImplementation(
  async (name: string, callback: (event: { payload: Envelope }) => void) => {
    listeners.push({ name, emit: (payload) => callback({ payload }) });
    return unlistenMock;
  },
);

afterEach(() => {
  listeners.length = 0;
  invokeMock.mockReset();
  unlistenMock.mockReset();
});

describe('runChatTurn', () => {
  it('asks for Max Mode only when the model needs it', async () => {
    invokeMock.mockImplementation(async () => {
      emit({ runId: RUN, type: 'end', exit_code: 0, stderr: '' });
      return RUN;
    });
    const quiet = { onText: () => undefined, onRead: () => undefined };

    await runChatTurn({ request: request({ isMaxMode: true }), ...quiet });
    await runChatTurn({ request: request({}), ...quiet });

    const [withMax, without] = invokeMock.mock.calls.map(([, payload]) => payload.args);
    expect(withMax.cursorMaxMode).toBe(true);
    expect(without).not.toHaveProperty('cursorMaxMode');
  });

  it('spawns a chat turn, streams the answer and the files it read', async () => {
    invokeMock.mockImplementation(async () => {
      emit({ runId: 'another-run', type: 'line', line: assistant([{ type: 'text', text: 'no' }]) });
      emit({
        runId: RUN,
        type: 'line',
        line: assistant([
          {
            type: 'tool_use',
            id: 't1',
            name: 'Read',
            input: { file_path: '/code/harborline/payments-api/src/questionnaire/steps.ts' },
          },
        ]),
      });
      emit({
        runId: RUN,
        type: 'line',
        line: assistant([{ type: 'text', text: '**It lives in payments-api.**' }]),
      });
      emit({ runId: RUN, type: 'end', exit_code: 0, stderr: '' });
      return RUN;
    });
    const text: string[] = [];
    const reads: string[] = [];

    const outcome = await runChatTurn({
      request: request({ effort: 'medium' }),
      onText: (delta) => text.push(delta),
      onRead: (path) => reads.push(path),
    });

    expect(outcome).toEqual({ status: 'done' });
    expect(text.join('')).toBe('**It lives in payments-api.**');
    expect(reads).toEqual(['payments-api/src/questionnaire/steps.ts']);
    expect(listeners.map((listener) => listener.name)).toEqual(['chat_event']);
    expect(invokeMock).toHaveBeenCalledWith('chat_turn', {
      args: {
        runId: RUN,
        chatId: 'chat-consent',
        provider: 'anthropic',
        model: 'claude-sonnet-5',
        prompt: 'Where is the consent step defined?',
        systemPrompt: 'Answer from the Harborline code.',
        effort: 'medium',
      },
    });
    expect(unlistenMock).toHaveBeenCalledTimes(1);
  });

  it('streams each partial delta once and drops the whole block that repeats them', async () => {
    const streamed = (text: string) =>
      JSON.stringify({
        type: 'stream_event',
        event: { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text } },
        parent_tool_use_id: null,
      });
    invokeMock.mockImplementation(async () => {
      emit({ runId: PARTIAL_RUN, type: 'line', line: streamed('It lives ') });
      emit({ runId: PARTIAL_RUN, type: 'line', line: streamed('in payments-api.') });
      emit({
        runId: PARTIAL_RUN,
        type: 'line',
        line: assistant([{ type: 'text', text: 'It lives in payments-api.' }]),
      });
      emit({ runId: PARTIAL_RUN, type: 'end', exit_code: 0, stderr: '' });
      return PARTIAL_RUN;
    });
    const text: string[] = [];

    const outcome = await runChatTurn({
      request: request({ runId: PARTIAL_RUN }),
      onText: (delta) => text.push(delta),
      onRead: () => undefined,
    });

    expect(outcome).toEqual({ status: 'done' });
    expect(text).toEqual(['It lives ', 'in payments-api.']);
  });

  it('asks Rust for the chat images and names the new message, never a path', async () => {
    invokeMock.mockImplementation(async () => {
      emit({ runId: RUN, type: 'line', line: assistant([{ type: 'text', text: 'Seen.' }]) });
      emit({ runId: RUN, type: 'end', exit_code: 0, stderr: '' });
      return RUN;
    });

    await runChatTurn({
      request: request({ images: { messageId: 'asked' as ChatMessageId } }),
      onText: () => undefined,
      onRead: () => undefined,
    });

    const [, payload] = invokeMock.mock.calls[0] ?? [];
    expect(payload).toEqual({
      args: expect.objectContaining({ images: true, messageId: 'asked' }),
    });
    expect(JSON.stringify(payload)).not.toContain('/');
  });

  it('asks Rust to hold a turn that nobody pressed for, and tells when it was refused', async () => {
    invokeMock.mockRejectedValue({
      kind: 'not_confined',
      message: 'codex cannot be held to the project folders',
    });

    const outcome = await runChatTurn({
      request: request({ provider: 'codex', isConfinedOnly: true }),
      onText: () => undefined,
      onRead: () => undefined,
    });

    expect(invokeMock.mock.calls[0]?.[1]).toEqual({
      args: expect.objectContaining({ isConfinedOnly: true }),
    });
    expect(outcome).toMatchObject({ status: 'failed', isUnconfined: true });
  });

  it('fails with the refusal when the provider cannot be read-only', async () => {
    invokeMock.mockRejectedValue({
      kind: 'not_read_only',
      message: 'chat cannot run read-only on gemini',
    });

    const outcome = await runChatTurn({
      request: request({ provider: 'gemini' }),
      onText: () => undefined,
      onRead: () => undefined,
    });

    expect(outcome).toEqual({
      status: 'failed',
      error: 'Chat needs a provider that can run read-only: Claude, Codex or Cursor',
    });
  });

  it('fails a partial answer when the provider reports a failure after some text', async () => {
    invokeMock.mockImplementation(async () => {
      emit({
        runId: RUN,
        type: 'line',
        line: assistant([{ type: 'text', text: 'It lives in payments-api' }]),
      });
      emit({
        runId: RUN,
        type: 'line',
        line: JSON.stringify({
          type: 'result',
          subtype: 'error_during_execution',
          error: 'The session ran out of context.',
        }),
      });
      emit({ runId: RUN, type: 'end', exit_code: 0, stderr: '' });
      return RUN;
    });
    const text: string[] = [];

    const outcome = await runChatTurn({
      request: request({}),
      onText: (delta) => text.push(delta),
      onRead: () => undefined,
    });

    expect(text.join('').trim()).toBe('It lives in payments-api');
    expect(outcome).toEqual({ status: 'failed', error: 'The session ran out of context.' });
  });

  it('fails a partial answer when the process exits with an error', async () => {
    invokeMock.mockImplementation(async () => {
      emit({
        runId: RUN,
        type: 'line',
        line: assistant([{ type: 'text', text: 'It lives in' }]),
      });
      emit({ runId: RUN, type: 'end', exit_code: 1, stderr: 'stream closed' });
      return RUN;
    });

    const outcome = await runChatTurn({
      request: request({}),
      onText: () => undefined,
      onRead: () => undefined,
    });

    expect(outcome).toEqual({ status: 'failed', error: 'stream closed' });
  });

  it('fails with the provider output when it ends without an answer', async () => {
    invokeMock.mockImplementation(async () => {
      emit({ runId: RUN, type: 'line', line: 'Not logged in. Run claude login.' });
      emit({ runId: RUN, type: 'end', exit_code: 1, stderr: 'auth required' });
      return RUN;
    });

    const outcome = await runChatTurn({
      request: request({}),
      onText: () => undefined,
      onRead: () => undefined,
    });

    expect(outcome).toEqual({
      status: 'failed',
      error: 'Not logged in. Run claude login.\nauth required',
    });
  });
});
