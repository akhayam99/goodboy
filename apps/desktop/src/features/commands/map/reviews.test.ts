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

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  EXPANDED_THREAD_ID,
  SESSION_ID,
  THREAD_IDS,
  seedResolveScene,
} from '../../../app/components/MockScene/scenes/resolveSeed';
import { bindTarget } from '../../actions/registry';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import type { PlanInputStep } from '../plan';
import { resolveSpokenArgs } from '../resolve/resolveSpokenArgs';
import { riskOf } from '../riskOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { voiceTurnListOf } from '../../../test/voiceTurnListOf';

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  seedResolveScene({ expandedThreadId: EXPANDED_THREAD_ID });
});

type RunParams = {
  readonly step: PlanInputStep;
};

const runStep = async ({ step }: RunParams) => {
  const kit = voiceTestKit({ store, extra: commandMap, names: {} });
  await store.getState().startPlan({ utterance: 'test', ports: kit.ports, steps: [step] });
  return store.getState().voicePlan?.steps[0];
};

const livePlanId = (): string => store.getState().voicePlan?.id ?? '';

const confirm = async (): Promise<void> => {
  await store.getState().confirmStep({ planId: livePlanId(), stepIndex: 0 });
};

const cancel = async (): Promise<void> => {
  await store.getState().cancelPlan({ planId: livePlanId() });
};

type IdParams = {
  readonly id: string;
};

const byId = ({ id }: IdParams): AnyVoiceCommand => {
  const found = commandMap.find((command) => command.id === id);
  if (found === undefined) {
    throw new Error(`missing ${id}`);
  }
  return found;
};

type ThreadParams = {
  readonly threadId: string;
};

const availableOn = ({ threadId }: ThreadParams): ReadonlyArray<string> =>
  (
    bindTarget({
      state: store.getState(),
      target: { kind: 'reviewComment', sessionId: SESSION_ID, threadId },
    })?.resolve() ?? []
  )
    .filter((action) => action.blockedReason === null)
    .map((action) => action.id);

type ThreadStepParams = ThreadParams & {
  readonly commandId: string;
};

const threadStep = ({ commandId, threadId }: ThreadStepParams): PlanInputStep => ({
  commandId,
  args: { session: SESSION_ID, thread: threadId },
});

describe('the review commands that reach the host, an agent or delete text are confirm', () => {
  it.each([
    'review.push',
    'writeReview.submit',
    'writeReview.discard',
    'reviewComment.resolve',
    'reviewComment.accept',
    'reviewComment.postReplyNow',
    'reviewComment.replyFromRun',
    'reviewComment.retryFix',
    'reviewComment.startOver',
    'reviewComment.addToRun',
    'reviewComment.sendChangeToRun',
  ])('%s', (id) => {
    expect(riskOf({ command: byId({ id }) })).toBe('confirm');
  });

  it.each([
    'review.next',
    'review.previous',
    'reviewComment.openInDiff',
    'reviewComment.openOnGithub',
    'reviewComment.reply',
    'reviewComment.draft',
    'reviewComment.startRun',
  ])('%s only opens something and runs at once', (id) => {
    expect(riskOf({ command: byId({ id }) })).toBe('read');
  });

  it('never starts agent work without a confirm', () => {
    const starts = commandMap.filter(
      (command) => command.id.startsWith('reviewComment.') && command.effect === 'spend',
    );

    expect(starts.map((command) => command.id).sort()).toEqual([
      'reviewComment.retryFix',
      'reviewComment.startOver',
    ]);
    expect(starts.filter((command) => riskOf({ command }) !== 'confirm')).toEqual([]);
  });
});

describe('the review comment the user means', () => {
  it('reads the comment open on screen when none is named', async () => {
    const result = await resolveSpokenArgs({
      schema: byId({ id: 'reviewComment.skip' }).args,
      raw: {},
      picked: {},
      outcomes: [],
      screen: { sessionId: SESSION_ID },
      risk: 'act',
      state: store.getState(),
    });

    expect(result).toEqual(
      expect.objectContaining({
        kind: 'resolved',
        args: expect.objectContaining({ session: SESSION_ID, thread: EXPANDED_THREAD_ID }),
      }),
    );
  });

  it('asks which comment when none is open and several wait', async () => {
    store.setState({ drawer: null });

    const result = await resolveSpokenArgs({
      schema: byId({ id: 'reviewComment.skip' }).args,
      raw: {},
      picked: {},
      outcomes: [],
      screen: { sessionId: SESSION_ID },
      risk: 'act',
      state: store.getState(),
    });

    expect(result.kind).toBe('clarify');
  });
});

describe('reviewComment.accept', () => {
  it('shows the card, accepts nothing before the yes, then accepts exactly the named comment', async () => {
    expect(availableOn({ threadId: EXPANDED_THREAD_ID })).toContain('reviewComment.accept');
    const acceptResolveQueueItem = vi.fn(async () => undefined);
    store.setState({ acceptResolveQueueItem });

    const step = await runStep({
      step: threadStep({ commandId: 'reviewComment.accept', threadId: EXPANDED_THREAD_ID }),
    });

    expect(step?.pending?.kind).toBe('confirm');
    expect(acceptResolveQueueItem).not.toHaveBeenCalled();

    await confirm();

    expect(acceptResolveQueueItem).toHaveBeenCalledTimes(1);
    expect(acceptResolveQueueItem).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: SESSION_ID, itemId: 'mock-resolve-item-retry-backoff' }),
    );
  });

  it('a cancel accepts nothing', async () => {
    const acceptResolveQueueItem = vi.fn(async () => undefined);
    store.setState({ acceptResolveQueueItem });
    await runStep({
      step: threadStep({ commandId: 'reviewComment.accept', threadId: EXPANDED_THREAD_ID }),
    });

    await cancel();

    expect(acceptResolveQueueItem).not.toHaveBeenCalled();
  });

  it('refuses the yes when the draft changed after the card', async () => {
    const acceptResolveQueueItem = vi.fn(async () => undefined);
    store.setState({ acceptResolveQueueItem });
    await runStep({
      step: threadStep({ commandId: 'reviewComment.accept', threadId: EXPANDED_THREAD_ID }),
    });

    store.setState({
      resolveItemDrafts: {
        [SESSION_ID]: {
          [EXPANDED_THREAD_ID]: { reply: 'A different reply', instruction: '', mode: 'read' },
        },
      },
    });
    await confirm();

    expect(acceptResolveQueueItem).not.toHaveBeenCalled();
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');
  });

  it('keeps the comment as it was when the write fails, and accepts on the retry after a new yes', async () => {
    store.setState({
      acceptResolveQueueItem: vi.fn(async () => {
        throw new Error('database is locked');
      }),
    });
    await runStep({
      step: threadStep({ commandId: 'reviewComment.accept', threadId: EXPANDED_THREAD_ID }),
    });
    await confirm();

    expect(store.getState().voicePlan?.steps[0]?.status).toBe('failed');

    const acceptResolveQueueItem = vi.fn(async () => undefined);
    store.setState({ acceptResolveQueueItem });
    await store.getState().retryStep({ planId: livePlanId(), stepIndex: 0 });
    expect(acceptResolveQueueItem).not.toHaveBeenCalled();

    await confirm();

    expect(acceptResolveQueueItem).toHaveBeenCalledTimes(1);
    expect(store.getState().voicePlan?.steps[0]?.status).toBe('done');
  });
});

describe('reviewComment.skip', () => {
  it('skips only the named comment and undoes through the history', async () => {
    const threadId =
      Object.values(THREAD_IDS).find((candidate) =>
        availableOn({ threadId: candidate }).includes('reviewComment.skip'),
      ) ?? '';
    expect(threadId).not.toBe('');
    const deferResolveQueueItem = vi.fn(async ({ itemId }: { readonly itemId: string }) => {
      const items = store.getState().sessionResolveQueueItems[SESSION_ID] ?? [];
      store.setState({
        sessionResolveQueueItems: {
          [SESSION_ID]: items.map((entry) =>
            entry.item.id === itemId
              ? {
                  item: { ...entry.item, deferredAt: 1 },
                  thread: { ...entry.thread, stage: 'parked' as const },
                }
              : entry,
          ),
        },
      });
    });
    store.setState({ deferResolveQueueItem });

    const step = await runStep({ step: threadStep({ commandId: 'reviewComment.skip', threadId }) });

    expect(step?.status).toBe('done');
    expect(availableOn({ threadId })).toContain('reviewComment.undo');
    const takeUpResolveQueueItem = vi.fn(async () => undefined);
    store.setState({ takeUpResolveQueueItem });

    const isUndone = await store.getState().undoHistoryEntry({
      entryId: voiceTurnListOf({ state: store.getState() })[0]?.id ?? '',
      ports: voiceTestKit({ store, extra: commandMap, names: {} }).ports,
    });

    expect(isUndone).toBe(true);
    expect(takeUpResolveQueueItem).toHaveBeenCalledTimes(1);
    expect(takeUpResolveQueueItem).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: SESSION_ID }),
    );
  });

  it('fails in plain words for a comment that is gone', async () => {
    const deferResolveQueueItem = vi.fn(async () => undefined);
    store.setState({ deferResolveQueueItem });

    const step = await runStep({
      step: threadStep({ commandId: 'reviewComment.skip', threadId: 'PRRT_gone' }),
    });

    expect(step?.status).toBe('failed');
    expect(deferResolveQueueItem).not.toHaveBeenCalled();
  });
});

describe('review.next', () => {
  it('opens the comment after the open one, in the same session', async () => {
    const before = store.getState().drawer;

    const step = await runStep({
      step: { commandId: 'review.next', args: { session: SESSION_ID } },
    });

    const after = store.getState().drawer;
    expect(step?.status).toBe('done');
    expect(after?.kind).toBe('conversation');
    expect(after).not.toEqual(before);
  });
});

describe('writeReview.discard', () => {
  it('a cancel discards nothing', async () => {
    const discardReview = vi.fn(async () => undefined);
    store.setState({ discardReview });

    await runStep({ step: { commandId: 'writeReview.discard', args: { session: SESSION_ID } } });
    await cancel();

    expect(discardReview).not.toHaveBeenCalled();
  });
});
