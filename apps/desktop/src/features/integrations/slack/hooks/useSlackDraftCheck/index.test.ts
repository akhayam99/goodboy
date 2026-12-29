// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook } from '@testing-library/react';
import { claimIntegrationDraft } from '@goodboy/db';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  storySqlite,
  type StoryStore,
} from '../../../../../store/storyHarness';
import {
  createFakeSlack,
  SLACK_ROOT_TS,
} from '../../../../../store/slices/slack-drafts/testing/fakeSlack';
import {
  DRAFT_BODY,
  DRAFT_ID,
  seedSlackDraft,
} from '../../../../../store/slices/slack-drafts/testing/seedSlackDraft';
import { useSlackDraftCheck } from './index';

const NOW = new Date('2026-12-27T10:00:00.000Z');
const CLAIM_LIVES_MS = 120_000;

let useAppStore: StoryStore;
let fake: ReturnType<typeof createFakeSlack>;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  fake = createFakeSlack();
  fake.plug();
  vi.useFakeTimers({ now: NOW });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

type PassParams = {
  readonly ms: number;
};

const pass = ({ ms }: PassParams) => vi.advanceTimersByTimeAsync(ms);

const comeToFront = () => window.dispatchEvent(new Event('focus'));

const spyOnCheck = () => {
  const check = vi.fn(async () => undefined);
  useAppStore.setState({ checkSentSlackDrafts: check });
  return check;
};

describe('looking for replies whose window closed before Slack answered', () => {
  it('shows the reply in the other window once that window comes to the front', async () => {
    const seeded = await seedSlackDraft({ useAppStore });
    renderHook(() => useSlackDraftCheck({ isReady: true }));
    await pass({ ms: 1_000 });
    await claimIntegrationDraft({
      db: storySqlite(),
      id: DRAFT_ID,
      body: DRAFT_BODY,
      sinceTs: SLACK_ROOT_TS,
    });
    await pass({ ms: CLAIM_LIVES_MS });

    comeToFront();
    await pass({ ms: 100 });

    expect(seeded.current()).toMatchObject({ id: DRAFT_ID, status: 'sent' });
    expect(seeded.current().decidedAt).not.toBeNull();
    expect(fake.slack.posts).toEqual([]);
  });

  it('looks once a minute at most, and makes up for a return that came too early', async () => {
    const check = spyOnCheck();
    renderHook(() => useSlackDraftCheck({ isReady: true }));
    expect(check).toHaveBeenCalledTimes(1);

    await pass({ ms: 10_000 });
    comeToFront();
    comeToFront();
    await pass({ ms: 49_000 });
    expect(check).toHaveBeenCalledTimes(1);
    await pass({ ms: 1_000 });
    expect(check).toHaveBeenCalledTimes(2);

    await pass({ ms: 300_000 });
    expect(check).toHaveBeenCalledTimes(2);
    comeToFront();
    expect(check).toHaveBeenCalledTimes(3);
  });

  it('looks at nothing before the app is ready, behind another window, or once it is gone', async () => {
    const check = spyOnCheck();
    const { rerender, unmount } = renderHook(({ isReady }) => useSlackDraftCheck({ isReady }), {
      initialProps: { isReady: false },
    });
    comeToFront();
    expect(check).not.toHaveBeenCalled();

    rerender({ isReady: true });
    await pass({ ms: 120_000 });
    const hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(check).toHaveBeenCalledTimes(1);

    hasFocus.mockReturnValue(true);
    comeToFront();
    comeToFront();
    unmount();
    comeToFront();
    await pass({ ms: 120_000 });
    expect(check).toHaveBeenCalledTimes(2);
  });
});
