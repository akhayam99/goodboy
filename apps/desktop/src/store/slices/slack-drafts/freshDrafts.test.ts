// @vitest-environment node
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type IntegrationDraft,
  type IntegrationDraftId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';

const { announceDataChanged, discardSlackDraft, loadOpenSlackDraftsForSession } = vi.hoisted(
  () => ({
    announceDataChanged: vi.fn(async (_params: unknown) => undefined),
    discardSlackDraft: vi.fn(),
    loadOpenSlackDraftsForSession: vi.fn(),
  }),
);

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);
vi.mock('../../../features/integrations/slack/drafts', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../features/integrations/slack/drafts')>()),
  discardSlackDraft,
  loadOpenSlackDraftsForSession,
}));
vi.mock('../../../shared/lib/dataChanged', () => ({
  announceDataChanged,
  listenDataChanged: vi.fn(async () => () => undefined),
}));

import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../storyHarness';

const sessionId = brandId<SessionId>({ value: 'ses-ledger-core' });

const draftOf = (id: string): IntegrationDraft => ({
  id: brandId<IntegrationDraftId>({ value: id }),
  workspaceId: brandId<WorkspaceId>({ value: 'ws-harborline' }),
  sessionId,
  provider: 'slack',
  verb: 'reply',
  target: { channelId: 'C-harborline', threadTs: '1700000000.000100' },
  body: 'Shipping the fix to payments-api today.',
  status: 'pending',
  createdAt: '2026-11-25T10:00:00.000Z',
  updatedAt: '2026-11-25T10:00:00.000Z',
  decidedAt: null,
});

const announced = (): ReadonlyArray<unknown> =>
  announceDataChanged.mock.calls.map((call) => Reflect.get(Object(call[0]), 'change'));

const deferred = <Value>() => {
  let resolve: (value: Value) => void = () => undefined;
  const promise = new Promise<Value>((done) => {
    resolve = done;
  });
  return { promise, resolve };
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  vi.clearAllMocks();
  loadOpenSlackDraftsForSession.mockReset();
  loadOpenSlackDraftsForSession.mockResolvedValue([]);
});

const idsOf = (): ReadonlyArray<string> =>
  (useAppStore.getState().sessionSlackDrafts[sessionId] ?? []).map((draft) => draft.id);

describe('loading the drafts of a session', () => {
  it('keeps the newer list when the older request settles last', async () => {
    const older = deferred<ReadonlyArray<IntegrationDraft>>();
    loadOpenSlackDraftsForSession.mockReturnValueOnce(older.promise);
    loadOpenSlackDraftsForSession.mockResolvedValueOnce([draftOf('new')]);
    const load = useAppStore.getState().loadSessionSlackDrafts;

    const first = load(sessionId);
    await load(sessionId);
    older.resolve([draftOf('old')]);
    await first;

    expect(idsOf()).toEqual(['new']);
  });

  it('leaves the session as it was when the load fails', async () => {
    useAppStore.setState({ sessionSlackDrafts: { [sessionId]: [draftOf('d1')] } });
    loadOpenSlackDraftsForSession.mockRejectedValueOnce(new Error('database is locked'));

    await useAppStore.getState().loadSessionSlackDrafts(sessionId);

    expect(idsOf()).toEqual(['d1']);
  });
});

describe('discarding a draft', () => {
  const discard = () => useAppStore.getState().discardSessionSlackDraft({ draft: draftOf('d1') });

  it('keeps a draft that arrived meanwhile, and tells the other windows after the write', async () => {
    useAppStore.setState({ sessionSlackDrafts: { [sessionId]: [draftOf('d1')] } });
    discardSlackDraft.mockImplementationOnce(async () => {
      expect(announced()).toEqual([]);
      return true;
    });
    loadOpenSlackDraftsForSession.mockResolvedValueOnce([draftOf('d3')]);

    await discard();

    expect(idsOf()).toEqual(['d3']);
    expect(announced()).toEqual([{ kind: 'slack-draft', sessionId }]);
  });

  it('is not undone by a load that started before it', async () => {
    const older = deferred<ReadonlyArray<IntegrationDraft>>();
    useAppStore.setState({ sessionSlackDrafts: { [sessionId]: [draftOf('d1')] } });
    loadOpenSlackDraftsForSession.mockReturnValueOnce(older.promise);
    discardSlackDraft.mockResolvedValueOnce(true);
    const load = useAppStore.getState().loadSessionSlackDrafts(sessionId);

    await discard();
    older.resolve([draftOf('d1')]);
    await load;

    expect(idsOf()).toEqual([]);
  });

  it('keeps the draft and announces nothing when the write fails', async () => {
    useAppStore.setState({ sessionSlackDrafts: { [sessionId]: [draftOf('d1')] } });
    discardSlackDraft.mockRejectedValueOnce(new Error('database is locked'));

    await expect(discard()).rejects.toThrow('database is locked');

    expect(idsOf()).toEqual(['d1']);
    expect(announced()).toEqual([]);
  });
});
