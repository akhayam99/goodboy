// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../store/storyHarness')).dbModuleMock());
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).dbLibModuleMock(),
);

import { brandId, type SessionExternalTask } from '@goodboy/types';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import {
  SESSION_ID,
  THREAD_IDS,
  seedResolveScene,
} from '../../app/components/MockScene/scenes/resolveSeed';
import { voiceScreenOf } from './voiceScreenOf';

type LinkedParams = Pick<SessionExternalTask, 'provider' | 'identifier' | 'title'>;

let store: StoryStore;

const commentLinesOf = (): ReadonlyArray<string> =>
  voiceScreenOf({ state: store.getState(), sessionId: SESSION_ID }).titles.filter((title) =>
    title.startsWith('Review comment'),
  );

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

describe('the review comments the model is told about', () => {
  it.each([THREAD_IDS.idempotency, THREAD_IDS.logRedact])(
    'puts the open comment %s first and says it is open',
    (threadId) => {
      seedResolveScene({ expandedThreadId: threadId });
      const lines = commentLinesOf();

      expect(lines[0]).toMatch(/^Review comment open now: /u);
      expect(lines.slice(1).every((line) => line.startsWith('Review comment: '))).toBe(true);
      expect(lines.length).toBeGreaterThan(1);
    },
  );

  it('marks none when no comment is open', () => {
    seedResolveScene({ expandedThreadId: null });

    expect(commentLinesOf().some((line) => line.includes('open now'))).toBe(false);
  });
});

describe('a session that was started from a Slack thread', () => {
  const linkedLinesOf = ({ provider, identifier, title }: LinkedParams): ReadonlyArray<string> => {
    seedResolveScene({ expandedThreadId: null });
    const task: SessionExternalTask = {
      sessionId: SESSION_ID,
      provider,
      externalId: 'linked',
      identifier,
      title,
      url: '',
      createdAt: brandId({ value: '2026-12-01T00:00:00.000Z' }),
    };
    store.setState({ sessionExternalTasks: { [SESSION_ID]: [task] } });
    return voiceScreenOf({ state: store.getState(), sessionId: SESSION_ID }).titles.filter((line) =>
      line.startsWith('Linked task'),
    );
  };

  it.each([
    { identifier: '#acme-layoffs', title: 'Thread in #acme-layoffs' },
    { identifier: 'Ada', title: 'Messages with Ada' },
    { identifier: '#payments-api: can the refund', title: 'can the refund wait?' },
  ])('never tells the model where it is or what it says: $title', (named) => {
    expect(linkedLinesOf({ provider: 'slack', ...named })).toEqual(['Linked task: a Slack thread']);
  });

  it('still names a task of a tracker', () => {
    expect(
      linkedLinesOf({ provider: 'linear', identifier: 'ACME-12', title: 'Retry cap' }),
    ).toEqual(['Linked task ACME-12: Retry cap']);
  });
});
