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
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { brandId, type AgentId, type OpenQuestion } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { dictateInto } from '../../../voice/testing/dictateInto';
import { openQuestionFor } from '../../../workspace/testing/sessionColumn';
import { PlainQuestion } from './PlainQuestion';
import { useOpenQuestions } from './useOpenQuestions';

const session = aSession();
const question: OpenQuestion = {
  ...openQuestionFor({ sessionId: session.id }),
  createdByAgentId: brandId<AgentId>({ value: 'agent-asker' }),
  suggestedAnswers: [],
  isBlocking: true,
};

const BOX = 'Your own answer';

const sendQuestionAsMessage = vi.fn(async (_: { readonly text: string }) => true);

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  sendQuestionAsMessage.mockClear();
  useOpenQuestions.setState({ drafts: {} });
  store.setState({ sessions: [session], sendQuestionAsMessage });
});

afterEach(cleanup);

describe('Send as message while words still arrive', () => {
  it('sends the whole words one time', async () => {
    render(
      <ToastProvider>
        <PlainQuestion
          sessionId={session.id}
          question={question}
          isGone={false}
          headingLevel={3}
          onDismiss={() => undefined}
          onSent={() => undefined}
          onLeave={() => undefined}
        />
      </ToastProvider>,
    );
    const { hear } = dictateInto({ element: screen.getByRole('textbox', { name: BOX }) });
    hear({ words: 'Ask' });
    fireEvent.click(screen.getByRole('button', { name: 'Send as message' }));
    await act(async () => undefined);
    expect(sendQuestionAsMessage).not.toHaveBeenCalled();

    hear({ words: 'Ask Robin before you round', isFinal: true });
    await act(async () => undefined);

    expect(sendQuestionAsMessage.mock.calls.map(([{ text }]) => text)).toEqual([
      'Ask Robin before you round',
    ]);
  });
});
