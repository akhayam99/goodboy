// @vitest-environment happy-dom

import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ChatMessage } from '@goodboy/types';
import { STORE_IMPORT_TIMEOUT_MS, importStore } from '../../../../store/storyHarness';
import { chatIdOf, chatMessageIdOf, isoDateTimeOf } from '../../../../__tests__/helpers/brandedIds';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).dbLibModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../../store/storyHarness')).dbModuleMock());

import { ChatAssistantMessage } from './ChatAssistantMessage';

const AT = isoDateTimeOf({ value: '2026-10-19T09:00:00.000Z' });
const RAW = "The 'gpt-6.1-sol' model is not supported when using Codex with a ChatGPT account.";

const failedReply = ({ error }: { readonly error: string | null }): ChatMessage => ({
  id: chatMessageIdOf({ value: 'reply-failed' }),
  chatId: chatIdOf({ value: 'chat-1' }),
  role: 'assistant',
  content: '',
  status: 'failed',
  reads: [],
  attachments: [],
  error,
  provider: 'codex',
  model: 'gpt-6.1-sol',
  effort: null,
  route: null,
  createdAt: AT,
  updatedAt: AT,
});

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

afterEach(cleanup);

describe('a failed Chat reply', () => {
  it('says in a sentence that the model is not available, with the raw error behind Details', () => {
    render(
      <ChatAssistantMessage message={failedReply({ error: RAW })} workspaceName="Harborline" />,
    );

    const alert = screen.getByRole('alert');
    expect(alert.textContent).toContain(
      'The model "gpt-6.1-sol" isn\'t available with this account.',
    );
    expect(alert.textContent).not.toContain('ChatGPT account');
    fireEvent.click(screen.getByRole('button', { name: /details/i }));
    expect(screen.getByRole('alert').textContent).toContain(RAW);
  });

  it('keeps a plain error as it is', () => {
    render(
      <ChatAssistantMessage
        message={failedReply({ error: 'connection reset by peer' })}
        workspaceName="Harborline"
      />,
    );

    expect(screen.getByRole('alert').textContent).toContain('connection reset by peer');
  });

  it('says the reply stopped early when there is no error text', () => {
    render(
      <ChatAssistantMessage message={failedReply({ error: null })} workspaceName="Harborline" />,
    );

    expect(screen.getByRole('alert').textContent).toContain('The reply stopped early.');
  });
});
