// @vitest-environment happy-dom

import { renderHook, waitFor } from '@testing-library/react';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import {
  SLACK_CHANNEL,
  SLACK_ROOT_TS,
} from '../../../../store/slices/slack-drafts/testing/fakeSlack';
import {
  DRAFT_ID,
  DRAFT_WORKSPACE,
  seedSlackDraft,
} from '../../../../store/slices/slack-drafts/testing/seedSlackDraft';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

let useAppStore: StoryStore;
let useSlackDraft: typeof import('./index').useSlackDraft;

beforeAll(async () => {
  useAppStore = await importStore();
  ({ useSlackDraft } = await import('./index'));
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

const HERE = { workspaceId: DRAFT_WORKSPACE, channelId: SLACK_CHANNEL, threadTs: SLACK_ROOT_TS };

describe('useSlackDraft', () => {
  it('finds the draft of this thread, and drops it at once on another thread', async () => {
    await seedSlackDraft({ useAppStore });
    const { result, rerender } = renderHook((props) => useSlackDraft(props), {
      initialProps: HERE,
    });
    await waitFor(() => expect(result.current?.id).toBe(DRAFT_ID));

    rerender({ ...HERE, threadTs: '1700000099.000100' });

    expect(result.current).toBeNull();
  });

  it('reads again when a draft was answered somewhere else', async () => {
    const seeded = await seedSlackDraft({ useAppStore });
    const { result } = renderHook(() => useSlackDraft(HERE));
    await waitFor(() => expect(result.current?.id).toBe(DRAFT_ID));

    await useAppStore.getState().discardSessionSlackDraft({ draft: seeded.current() });

    await waitFor(() => expect(result.current).toBeNull());
  });
});
