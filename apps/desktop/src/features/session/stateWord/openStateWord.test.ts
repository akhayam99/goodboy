// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type OpenQuestionId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { openStateWord } from './openStateWord';

const WORKSPACE = brandId<WorkspaceId>({ value: 'ws-harborline' });
const OTHER = brandId<SessionId>({ value: 'session-ledger-export' });
const PRESSED = brandId<SessionId>({ value: 'session-webhook-retry' });

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    currentWorkspaceId: WORKSPACE,
    currentSessionId: PRESSED,
    sessions: [OTHER, PRESSED].map((id) => aSession({ id, workspaceId: WORKSPACE })),
    pendingOpenQuestionDeliveries: {
      [PRESSED]: {
        attemptId: 'attempt-merchants',
        askingAgentIds: [],
        pairs: [
          {
            id: brandId<OpenQuestionId>({ value: 'question-merchants' }),
            text: 'Which merchants?',
            answer: 'Only the 214',
          },
        ],
        error: 'The agent was busy',
      },
    },
  });
});

afterEach(() => {
  document.body.innerHTML = '';
});

describe('openStateWord', () => {
  it.each(['data-pane-cell', 'data-pane-solo'])(
    'focuses the ask of the session you pressed, in its %s, past another session',
    async (surface) => {
      document.body.innerHTML = `
        <div data-pane-cell="${OTHER}">
          <section data-overview-section="needs-you"><button id="other">Answer</button></section>
        </div>
        <div ${surface}="${PRESSED}">
          <section data-overview-section="needs-you"><button id="pressed">Answer</button></section>
        </div>`;
      const session = useAppStore.getState().sessions.find(({ id }) => id === PRESSED);
      if (session === undefined) {
        throw new Error('no session');
      }

      await openStateWord({ session });

      expect(document.activeElement?.id).toBe('pressed');
    },
  );
});
