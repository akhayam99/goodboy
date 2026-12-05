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
import type { ChatId, ChatMessage, ChatSummary, IsoDateTime, WorkspaceId } from '@goodboy/types';
import { brandId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { ToastProvider } from '../../../../shared/components/Toast';
import { currentStack } from '../../../../store/slices/navigation/currentStack';
import { startRunDetailOf } from '../../../session/startRun/startRunDetailOf';
import { startRunEventName } from '../../../session/startRun/startRunEventName';
import type { WorkBriefDrafts } from '../../hooks/useWorkBriefDrafts';
import { TurnIntoWorkPanel } from '.';

const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'ws-harborline' });
const CHAT_ID = brandId<ChatId>({ value: 'chat-consent' });
const AT = brandId<IsoDateTime>({ value: '2026-09-28T10:00:00.000Z' });

const CHAT: ChatSummary = {
  id: CHAT_ID,
  workspaceId: WORKSPACE_ID,
  title: 'Where is the consent step defined?',
  provider: 'anthropic',
  model: 'sonnet-5',
  effort: null,
  pinnedAt: null,
  archivedAt: null,
  lastActivityAt: AT,
  createdAt: AT,
  updatedAt: AT,
  preview: null,
  modelsUsed: [],
  messageCount: 0,
};

const NO_MESSAGES: ReadonlyArray<ChatMessage> = [];

const DRAFTS: WorkBriefDrafts = {
  read: () => ({
    anchorMessageId: null,
    projectIds: null,
    brief: {
      title: 'Ask for consent again when the policy changes',
      goal: 'Ask for consent again when the policy version changes.',
      know: [],
      files: [],
      projects: [],
    },
  }),
  write: () => undefined,
  clear: () => undefined,
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

describe('Turn into work on an existing session', () => {
  it('opens Start a run in that session with the brief and creates no session', async () => {
    const session = aSession({ workspaceId: WORKSPACE_ID, goal: 'Refund flow for storefront-web' });
    const texts: Array<string> = [];
    const listen = (event: Event): void => {
      texts.push(startRunDetailOf({ event }));
    };
    window.addEventListener(startRunEventName({ sessionId: session.id }), listen);
    render(
      <ToastProvider>
        <TurnIntoWorkPanel
          chat={CHAT}
          messages={NO_MESSAGES}
          anchorMessageId={null}
          drafts={DRAFTS}
          onClose={vi.fn()}
          onDone={vi.fn()}
        />
      </ToastProvider>,
    );

    await screen.findByDisplayValue('Ask for consent again when the policy version changes.');
    act(() => {
      useAppStore.setState({ sessions: [session] });
    });
    fireEvent.click(screen.getByRole('tab', { name: 'Add to a session' }));
    fireEvent.click(screen.getByRole('combobox', { name: 'Session' }));
    fireEvent.click(screen.getByRole('option', { name: /Refund flow/ }));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Add to session' }));
    });

    await waitFor(() => expect(texts).toHaveLength(1));
    window.removeEventListener(startRunEventName({ sessionId: session.id }), listen);
    expect(texts[0]).toMatch(/^Ask for consent again when the policy changes\n\nAsk for consent/);
    expect(useAppStore.getState().sessions).toHaveLength(1);
    const stack = currentStack(useAppStore.getState());
    expect(stack.entries[stack.index]?.place).toMatchObject({
      at: 'session',
      sessionId: session.id,
    });
  });
});
