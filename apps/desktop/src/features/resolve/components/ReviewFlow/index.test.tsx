// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(() => new Promise<never>(() => undefined)),
}));
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  EXPANDED_THREAD_ID,
  SESSION,
  THREAD_IDS,
  seedResolveScene,
} from '../../../../app/components/MockScene/scenes/resolveSeed';
import type { AgentId, ResolveBatch } from '@goodboy/types';
import { BranchPage } from '../../../branch/components/BranchPage';
import { DrawerHost } from '../../../../app/components/DrawerHost';
import { requestReview } from '../../../review/reviewRequest';

type StoreState = ReturnType<StoryStore['getState']>;

const BATCH: ResolveBatch = {
  id: 'batch-1',
  sessionId: SESSION.id,
  threadIds: [],
  launchChoice: {
    provider: 'anthropic',
    model: 'claude-sonnet-5',
    effort: null,
    commitStyle: null,
    hint: null,
  },
  createdAt: 1,
};

let useAppStore: StoryStore;
let restore: Partial<StoreState> = {};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
  useAppStore.setState(restore);
  restore = {};
});

const stub = (actions: Partial<StoreState>): void => {
  const state = useAppStore.getState();
  restore = {
    ...Object.fromEntries(Object.keys(actions).map((key) => [key, state[key as keyof StoreState]])),
    ...restore,
  };
  useAppStore.setState(actions);
};

const settle = async (): Promise<void> => {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
};

const mount = async ({
  threadId,
  selectable = false,
}: {
  readonly threadId: string | null;
  readonly selectable?: boolean;
}): Promise<void> => {
  seedResolveScene({ expandedThreadId: threadId, selectable });
  render(
    <ToastProvider>
      <BranchPage session={SESSION} workingDir={null} />
      <DrawerHost />
    </ToastProvider>,
  );
  await settle();
};

const FAILED_THREAD_ID = 'PRRT_thread_idempotency';
const NOT_STARTED_THREAD_ID = 'PRRT_thread_retry_constant';
const READY_SELECTABLE_COUNT = 2;

const mountFailed = async ({
  failure,
  threadId = FAILED_THREAD_ID,
}: {
  readonly failure: 'run' | 'history';
  readonly threadId?: string;
}): Promise<void> => {
  seedResolveScene({ expandedThreadId: threadId, failure });
  render(
    <ToastProvider>
      <BranchPage session={SESSION} workingDir={null} />
      <DrawerHost />
    </ToastProvider>,
  );
  await settle();
};

type FirstParams = {
  readonly items: ReadonlyArray<HTMLElement>;
};

const firstOf = ({ items }: FirstParams): HTMLElement => {
  const first = items[0];
  if (first === undefined) {
    throw new Error('no element');
  }
  return first;
};

const list = (): HTMLElement => screen.getByRole('navigation', { name: 'Review' });

const row = (name: RegExp): HTMLElement =>
  Array.from(list().querySelectorAll<HTMLElement>('button[data-thread-id]')).find((candidate) =>
    name.test(candidate.textContent ?? ''),
  ) ??
  (() => {
    throw new Error(`no row ${String(name)}`);
  })();

const rowDescribed = (name: RegExp): HTMLElement =>
  Array.from(list().querySelectorAll<HTMLElement>('button[data-thread-id]')).find((candidate) =>
    name.test(candidate.getAttribute('aria-description') ?? ''),
  ) ??
  (() => {
    throw new Error(`no row described ${String(name)}`);
  })();

const bar = (): HTMLElement => screen.getByRole('toolbar', { name: 'Comment actions' });

const headerPush = (name: RegExp): HTMLElement =>
  screen.getAllByRole('button', { name }).find((button) => !list().contains(button)) ??
  (() => {
    throw new Error(`no header button ${String(name)}`);
  })();

const comment = (): HTMLElement => screen.getByRole('article', { name: 'Comment' });

const drawerOf = (): HTMLElement =>
  document.querySelector<HTMLElement>('[data-slot="review-comment-drawer"]') ??
  (() => {
    throw new Error('no comment drawer');
  })();

const showResolved = (): void => {
  fireEvent.click(screen.getByRole('tab', { name: /^Resolved/ }));
};

const focusedThread = (): string | null => comment().getAttribute('data-review-comment');

const press = (key: string, code: string, init: KeyboardEventInit = {}): void => {
  fireEvent.keyDown(document.activeElement ?? list(), { key, code, ...init });
};

describe('Review as one flow', () => {
  it('shows the list and the focused comment side by side, with no drawer', async () => {
    await mount({ threadId: EXPANDED_THREAD_ID });

    expect(within(list()).getByRole('region', { name: 'Needs you' })).toBeDefined();
    expect(within(list()).getByRole('region', { name: 'Working' })).toBeDefined();
    expect(within(list()).getByRole('region', { name: 'Done' })).toBeDefined();
    expect(within(list()).getByRole('region', { name: 'Left open on GitHub' })).toBeDefined();
    expect(focusedThread()).toBe(EXPANDED_THREAD_ID);
    expect(screen.queryByRole('complementary', { name: 'Conversation' })).toBeNull();
    expect(document.querySelector('[data-conversation-slot]')).toBeNull();
    expect(within(bar()).getByRole('button', { name: /^Apply fix/ })).toBeDefined();
    expect(
      comment().compareDocumentPosition(bar()) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('counts each state group in its own title and has no summary line or filter menu', async () => {
    await mount({ threadId: null });

    const open = within(list()).getByRole('region', { name: 'Needs you' });
    expect(within(open).getByRole('heading').textContent).toMatch(/^Needs you( \d+)?$/);
    showResolved();
    expect(within(list()).getByRole('region', { name: 'Done' })).toBeDefined();
    expect(screen.queryByLabelText('Comment summary')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Filter comments' })).toBeNull();
  });

  it('keeps every group open, Left open last and Replied under Done, with no fold control', async () => {
    await mount({ threadId: null });

    const leftOpen = within(list()).getByRole('region', { name: 'Left open on GitHub' });
    expect(within(leftOpen).getAllByRole('listitem').length).toBeGreaterThan(0);
    expect(
      list().querySelectorAll('[aria-expanded]:not([aria-haspopup]):not([data-row-work] *)'),
    ).toHaveLength(0);

    showResolved();
    expect(within(list()).getByRole('region', { name: 'Done' })).toBeDefined();
    expect(within(list()).queryByRole('region', { name: 'Needs you' })).toBeNull();
  });

  it('orders the groups Needs you, Working, Done, Left open', async () => {
    await mount({ threadId: null });

    const titles = within(list())
      .getAllByRole('region')
      .map((region) => region.getAttribute('aria-label'));
    const wanted = ['Needs you', 'Working', 'Done', 'Left open on GitHub'];
    expect(titles).toEqual(wanted.filter((title) => titles.includes(title)));
    expect(titles[0]).toBe('Needs you');
  });

  it('names every state with its own word and never says Resolve on a control', async () => {
    await mount({ threadId: null });
    const openWords = Array.from(list().querySelectorAll('[data-row-state]')).map(
      (node) => node.textContent ?? '',
    );
    showResolved();

    const words = [
      ...openWords,
      ...Array.from(list().querySelectorAll('[data-row-state]')).map(
        (node) => node.textContent ?? '',
      ),
    ];
    for (const word of ['Fix ready', 'Question']) {
      expect(words, word).toContain(word);
    }
    for (const word of ['Working', 'Applied', 'Needs you']) {
      expect(words, word).not.toContain(word);
    }
    expect(words).not.toContain('Skipped');
    expect(words).not.toContain('Pushed');
    expect(words).not.toContain('Accepted');
    const labels = screen.getAllByRole('button').map((button) => button.textContent ?? '');
    expect(labels.filter((label) => /^Resolve\b/.test(label) && label !== 'Resolve')).toEqual([]);
    fireEvent.click(
      firstOf({ items: Array.from(list().querySelectorAll('button[data-thread-id]')) }),
    );
    await settle();
    expect(within(comment()).queryByRole('button', { name: 'Resolve' })).toBeNull();
  });

  it('puts Fix on a not started row, answers with Starting and ignores a second click', async () => {
    const createResolveBatch = vi.fn<StoreState['createResolveBatch']>(
      () => new Promise<ResolveBatch>(() => undefined),
    );
    stub({ createResolveBatch });
    await mount({ threadId: NOT_STARTED_THREAD_ID });

    const item = list().querySelector(`[data-thread-id="${NOT_STARTED_THREAD_ID}"]`)?.closest('li');
    if (item === null || item === undefined) {
      throw new Error('no row item');
    }
    const fix = within(item).getByRole('button', { name: 'Fix' });
    fireEvent.click(fix);
    await waitFor(() => expect(fix.getAttribute('aria-busy')).toBe('true'));
    expect(item.querySelector('[data-item-work-word]')?.textContent).toBe('Starting');
    fireEvent.click(fix);
    await settle();

    expect(createResolveBatch).toHaveBeenCalledOnce();
    expect(createResolveBatch.mock.calls[0]?.[0].threadIds).toEqual([NOT_STARTED_THREAD_ID]);
    expect(bar().querySelector('[data-review-verb="reviewComment.draft"]')).not.toBeNull();
  });

  it('checks a not started row from its checkbox and shows the selection bar', async () => {
    await mount({ threadId: null, selectable: true });

    expect(screen.queryByRole('toolbar', { name: 'Selected comments' })).toBeNull();
    const boxes = within(list()).getAllByRole('checkbox');
    expect(boxes.length).toBeGreaterThan(READY_SELECTABLE_COUNT);
    fireEvent.click(boxes[0] as HTMLElement);

    const bar = screen.getByRole('toolbar', { name: 'Selected comments' });
    expect(within(bar).getByText('1 selected')).toBeDefined();
    fireEvent.click(within(bar).getByRole('button', { name: 'Clear selection' }));
    expect(screen.queryByRole('toolbar', { name: 'Selected comments' })).toBeNull();
  });

  it('toggles the focused row with X and selects every not started comment with Cmd+A', async () => {
    await mount({ threadId: NOT_STARTED_THREAD_ID, selectable: true });

    row(/config\.ts/).focus();
    press('x', 'KeyX');
    expect(useAppStore.getState().reviewSelection[SESSION.id]).toEqual([NOT_STARTED_THREAD_ID]);
    press('x', 'KeyX');
    expect(useAppStore.getState().reviewSelection[SESSION.id]).toEqual([]);

    press('a', 'KeyA', { ctrlKey: true });
    const all = useAppStore.getState().reviewSelection[SESSION.id] ?? [];
    expect(all.length).toBeGreaterThan(1);
    expect(all).toContain(NOT_STARTED_THREAD_ID);
    expect(all).not.toContain(EXPANDED_THREAD_ID);
    expect(
      within(screen.getByRole('toolbar', { name: 'Selected comments' })).getByText(
        `${all.length} selected`,
      ),
    ).toBeDefined();
  });

  describe('the Fix comments drawer entry', () => {
    const openedDrawer = () => {
      const { drawer } = useAppStore.getState();
      return drawer?.kind === 'fix-comments' ? drawer : null;
    };

    const currentRow = (): string | null =>
      list().querySelector('[aria-current="true"]')?.getAttribute('data-thread-id') ?? null;

    it('starts the fix of the selected comment and opens no panel', async () => {
      const spawnAgent = vi.fn<StoreState['spawnAgent']>(async () => 'agent-1' as AgentId);
      const createResolveBatch = vi.fn<StoreState['createResolveBatch']>(async () => BATCH);
      stub({ spawnAgent, createResolveBatch });
      await mount({ threadId: NOT_STARTED_THREAD_ID });

      expect(openedDrawer()).toBeNull();
      fireEvent.click(within(bar()).getByRole('button', { name: /^Fix/ }));

      await waitFor(() => expect(spawnAgent).toHaveBeenCalledOnce());
      expect(createResolveBatch.mock.calls[0]?.[0].threadIds).toEqual([NOT_STARTED_THREAD_ID]);
      expect(openedDrawer()).toBeNull();
    });

    it('keeps the list and its selected comment where they are when it starts', async () => {
      const createResolveBatch = vi.fn<StoreState['createResolveBatch']>(
        () => new Promise(() => undefined),
      );
      stub({ createResolveBatch });
      await mount({ threadId: NOT_STARTED_THREAD_ID });

      const before = currentRow();
      expect(before).toBe(NOT_STARTED_THREAD_ID);
      fireEvent.click(within(bar()).getByRole('button', { name: /^Fix/ }));

      await waitFor(() => expect(createResolveBatch).toHaveBeenCalledOnce());
      expect(currentRow()).toBe(before);
    });

    it('opens with F on the selection without taking focus', async () => {
      await mount({ threadId: NOT_STARTED_THREAD_ID, selectable: true });

      row(/config\.ts/).focus();
      press('x', 'KeyX');
      press('f', 'KeyF');

      expect(openedDrawer()?.payload.threadIds).toEqual([NOT_STARTED_THREAD_ID]);
      expect(useAppStore.getState().reviewSelection[SESSION.id]).toEqual([NOT_STARTED_THREAD_ID]);
      expect(currentRow()).toBe(NOT_STARTED_THREAD_ID);
    });

    it('opens the drawer with the whole selection from the selection bar', async () => {
      await mount({ threadId: null, selectable: true });

      row(/config\.ts/).focus();
      press('a', 'KeyA', { ctrlKey: true });
      const selected = [...(useAppStore.getState().reviewSelection[SESSION.id] ?? [])];
      expect(selected.length).toBeGreaterThan(2);
      const selection = screen.getByRole('toolbar', { name: 'Selected comments' });
      fireEvent.click(within(selection).getByRole('button', { name: `Fix ${selected.length}` }));

      expect([...(openedDrawer()?.payload.threadIds ?? [])]).toEqual(selected);
    });

    it('opens from a request raised before the Comments tab mounted', async () => {
      seedResolveScene({ expandedThreadId: null, selectable: true });
      requestReview({
        getState: useAppStore.getState,
        sessionId: SESSION.id,
        request: { kind: 'fix', threadIds: [NOT_STARTED_THREAD_ID] },
      });
      expect(useAppStore.getState().reviewLaunchRequests[SESSION.id]?.threadIds).toEqual([
        NOT_STARTED_THREAD_ID,
      ]);

      render(
        <ToastProvider>
          <BranchPage session={SESSION} workingDir={null} />
          <DrawerHost />
        </ToastProvider>,
      );

      await waitFor(() =>
        expect(openedDrawer()?.payload.threadIds).toEqual([NOT_STARTED_THREAD_ID]),
      );
      expect(useAppStore.getState().reviewLaunchRequests[SESSION.id]).toBeNull();
    });

    it('drops a request for a comment that is no longer on the page', async () => {
      seedResolveScene({ expandedThreadId: null });
      requestReview({
        getState: useAppStore.getState,
        sessionId: SESSION.id,
        request: { kind: 'fix', threadIds: ['PRRT_gone'] },
      });

      render(
        <ToastProvider>
          <BranchPage session={SESSION} workingDir={null} />
          <DrawerHost />
        </ToastProvider>,
      );
      await settle();

      expect(openedDrawer()).toBeNull();
      expect(useAppStore.getState().reviewLaunchRequests[SESSION.id]).toBeNull();
    });
  });

  it('says a queued batch comment is Queued on its row', async () => {
    seedResolveScene({ expandedThreadId: 'PRRT_thread_idempotency' });
    const state = useAppStore.getState();
    const attempts = state.sessionResolveAttempts[SESSION.id] ?? [];
    stub({
      sessionResolveAttempts: {
        ...state.sessionResolveAttempts,
        [SESSION.id]: attempts.map((attempt) =>
          attempt.threadIds.includes('PRRT_thread_idempotency')
            ? { ...attempt, phase: 'queued' as const, batchId: 'batch-1' }
            : attempt,
        ),
      },
    });
    render(
      <ToastProvider>
        <BranchPage session={SESSION} workingDir={null} />
        <DrawerHost />
      </ToastProvider>,
    );
    await settle();

    const work = row(/idempotency\.ts/)
      .closest('li')
      ?.querySelector('[data-row-work]');
    expect(work?.textContent).toContain('Queued');
    expect(row(/idempotency\.ts/).textContent).not.toContain('Queued');
    expect(within(comment()).getByText('Queued, after the current fix')).toBeDefined();
  });

  it('holds a note fix until the ready fix on the branch is applied or skipped', async () => {
    seedResolveScene({ expandedThreadId: 'PRRT_thread_idempotency' });
    const state = useAppStore.getState();
    const ready = (state.sessionResolveCandidates[SESSION.id] ?? []).find(
      (entry) => entry.candidate.state === 'ready',
    )?.candidate;
    const attempts = state.sessionResolveAttempts[SESSION.id] ?? [];
    stub({
      sessionResolveAttempts: {
        ...state.sessionResolveAttempts,
        [SESSION.id]: attempts.map((attempt) =>
          attempt.threadIds.includes('PRRT_thread_idempotency') && ready !== undefined
            ? {
                ...attempt,
                phase: 'queued' as const,
                batchId: 'batch-1',
                threadIds: [...attempt.threadIds, 'note:harborline-header'],
                mountTarget: ready.mountTarget,
              }
            : attempt,
        ),
      },
    });
    render(
      <ToastProvider>
        <BranchPage session={SESSION} workingDir={null} />
        <DrawerHost />
      </ToastProvider>,
    );
    await settle();

    const pane = within(comment());
    expect(pane.getByRole('status').textContent).toContain('Apply or skip the ready fix first');
    expect(pane.getByRole('button', { name: /^Apply/ }).textContent).toMatch(/^Apply/);
    expect(pane.getByRole('button', { name: 'Skip' }).textContent).toBe('Skip');
    expect(pane.queryByText('Queued, after the current fix')).toBeNull();
  });

  it('accepts with A: marks it, publishes nothing, and moves to the next open comment', async () => {
    const accept = vi.fn<StoreState['acceptResolveQueueItem']>(async () => undefined);
    const publish = vi.fn<StoreState['publishConversations']>(async () => ({ kind: 'missing' }));
    stub({
      acceptResolveQueueItem: accept,
      publishConversations: publish,
    });
    await mount({ threadId: EXPANDED_THREAD_ID });

    row(/retryPolicy\.ts:42/).focus();
    press('a', 'KeyA');

    await waitFor(() => expect(accept).toHaveBeenCalledOnce());
    expect(accept).toHaveBeenCalledWith(
      expect.objectContaining({ sessionId: SESSION.id, revision: 1, reply: expect.any(String) }),
    );
    expect(publish).not.toHaveBeenCalled();
    await waitFor(() => expect(focusedThread()).not.toBe(EXPANDED_THREAD_ID));
  });

  it('keeps the word and the author at full size, moves the chip to the tooltip and lets the file truncate first', async () => {
    await mount({ threadId: null });

    const changed = rowDescribed(/Comment changed/);
    expect(changed.querySelector('[data-row-author]')?.textContent).toBe('kenji-w');
    expect(changed.querySelector('[data-row-file]')?.textContent).toMatch(/\.ts/);
    expect(changed.querySelector('[data-row-state]')?.textContent).toBe('Fix ready');
    expect(changed.textContent).not.toContain('Comment changed');
  });

  it('names a real edit with the text before and after, who wrote it, and Keep the draft', async () => {
    await mount({ threadId: 'PRRT_thread_typo' });

    expect(rowDescribed(/Comment changed/)).toBeDefined();
    const card = within(comment()).getByRole('region', { name: 'Comment edited' });
    expect(within(card).getByText(/Edited by kenji-w/)).toBeDefined();
    expect(card.textContent).toContain('Also rename the flag to shouldRetry.');
    expect(
      within(bar()).getByRole('button', { name: /^Redraft with the new comment/ }),
    ).toBeDefined();
    const settle = vi.fn(async () => undefined);
    stub({ settleResolveSourceChange: settle });
    fireEvent.click(within(bar()).getByRole('button', { name: /^Keep the draft/ }));
    await waitFor(() =>
      expect(settle).toHaveBeenCalledWith({
        sessionId: SESSION.id,
        threadId: 'PRRT_thread_typo',
        keepDraft: true,
      }),
    );
  });

  it('shows a new reply as a fact and keeps Apply fix available', async () => {
    await mount({ threadId: 'PRRT_thread_retry_metrics' });

    expect(row(/Same loop should emit/).getAttribute('aria-description') ?? '').not.toContain(
      'Comment changed',
    );
    const note = within(comment()).getByText('New reply from nadia-p');
    expect(note).toBeDefined();
    expect(within(comment()).getAllByText(/A counter per give-up reason/).length).toBeGreaterThan(
      0,
    );
    expect(within(bar()).getByRole('button', { name: /^Apply fix/ })).toBeDefined();
  });

  it('shows the moved line as a chip in the drawer author row without changing its state', async () => {
    await mount({ threadId: 'PRRT_thread_flaky_test' });

    expect(document.querySelector('[data-drawer-author]')?.textContent ?? '').toContain(
      'The line moved',
    );
    expect(row(/This test sleeps/).getAttribute('aria-description') ?? '').not.toContain(
      'Comment changed',
    );
  });

  it('moves with J and K while the list has focus', async () => {
    await mount({ threadId: EXPANDED_THREAD_ID });
    row(/retryPolicy\.ts:42/).focus();

    press('j', 'KeyJ');
    await settle();
    const second = focusedThread();
    expect(second).not.toBe(EXPANDED_THREAD_ID);
    press('k', 'KeyK');
    await settle();
    expect(focusedThread()).toBe(EXPANDED_THREAD_ID);
  });

  it('replies without a change from one text box: R, type, Cmd+Enter, Enter adds a line', async () => {
    const refuse = vi.fn<StoreState['refuseResolveQueueItem']>(async () => undefined);
    stub({ refuseResolveQueueItem: refuse });
    await mount({ threadId: NOT_STARTED_THREAD_ID });

    row(/config\.ts/).focus();
    press('r', 'KeyR');
    const box = await within(comment()).findByRole('textbox', { name: 'Your reply' });
    fireEvent.change(box, { target: { value: 'We keep the cap at 6 on purpose.' } });
    expect(fireEvent.keyDown(box, { key: 'Enter', code: 'Enter' })).toBe(true);
    expect(refuse).not.toHaveBeenCalled();
    fireEvent.keyDown(box, { key: 'Enter', code: 'Enter', metaKey: true });

    await waitFor(() => expect(refuse).toHaveBeenCalledOnce());
    expect(refuse).toHaveBeenCalledWith(
      expect.objectContaining({ reply: 'We keep the cap at 6 on purpose.', revision: 1 }),
    );
  });

  it('drops the change with R on a proposal to review: Reply only goes out with the push', async () => {
    const switchToReplyOnly = vi.fn<StoreState['switchToReplyOnly']>(async () => undefined);
    stub({ switchToReplyOnly });
    await mount({ threadId: EXPANDED_THREAD_ID });

    expect(within(bar()).getByRole('button', { name: /^Reply only/ })).toBeDefined();
    row(/retryPolicy\.ts:42/).focus();
    press('r', 'KeyR');

    await waitFor(() =>
      expect(switchToReplyOnly).toHaveBeenCalledWith({
        sessionId: SESSION.id,
        threadId: EXPANDED_THREAD_ID,
      }),
    );
  });

  it('skips with S and undoes the skip from Left open', async () => {
    const defer = vi.fn<StoreState['deferResolveQueueItem']>(async () => undefined);
    const takeUp = vi.fn<StoreState['takeUpResolveQueueItem']>(async () => undefined);
    stub({
      deferResolveQueueItem: defer,
      takeUpResolveQueueItem: takeUp,
    });
    await mount({ threadId: EXPANDED_THREAD_ID });

    row(/retryPolicy\.ts:42/).focus();
    press('s', 'KeyS');
    await waitFor(() => expect(defer).toHaveBeenCalledOnce());

    const leftOpen = within(list()).getByRole('region', { name: 'Left open on GitHub' });
    fireEvent.click(firstOf({ items: within(leftOpen).getAllByRole('button') }));
    await settle();
    fireEvent.click(within(bar()).getByRole('button', { name: /^Undo skip/ }));
    await waitFor(() => expect(takeUp).toHaveBeenCalledOnce());
  });

  it('answers the agent with E on a question', async () => {
    await mount({ threadId: null });
    fireEvent.click(row(/Question/));
    await settle();
    row(/Question/).focus();
    press('e', 'KeyE');

    expect(await within(comment()).findByRole('textbox', { name: 'Your answer' })).toBeDefined();
    fireEvent.keyDown(within(comment()).getByRole('textbox', { name: 'Your answer' }), {
      key: 'Escape',
      code: 'Escape',
    });
    await settle();
    expect(within(comment()).queryByRole('textbox', { name: 'Your answer' })).toBeNull();
  });

  it('leaves Stop and the transcript of a drafting comment to its row, and Stop asks nothing', async () => {
    await mount({ threadId: null });
    const working = within(list()).getByRole('region', { name: 'Working' });
    const first = firstOf({ items: within(working).getAllByRole('listitem') });
    fireEvent.click(firstOf({ items: within(first).getAllByRole('button') }));
    await settle();

    const drawer = within(drawerOf());
    expect(drawer.queryAllByRole('button', { name: /^Apply fix|^Edit|^Reply/ })).toEqual([]);
    expect(drawer.queryByRole('button', { name: 'Open transcript' })).toBeNull();
    expect(screen.queryByTestId('resolve-run-status')).toBeNull();
    const work = first.querySelector<HTMLElement>('[data-row-work]');
    expect(work).not.toBeNull();
    const line = within(work ?? first);
    line.getByText('Fixing');
    line.getByRole('button', { name: 'Open transcript' });
    fireEvent.click(line.getByRole('button', { name: 'Stop' }));
    await settle();
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('opens the not started comment with Fix as its one primary, last at the right', async () => {
    await mount({ threadId: 'PRRT_thread_retry_constant' });

    const verbs = within(bar())
      .getAllByRole('button')
      .filter((button) => button.hasAttribute('data-review-verb'))
      .map((button) => button.getAttribute('data-review-verb'));
    expect(verbs).toEqual(['reviewComment.skip', 'reviewComment.reply', 'reviewComment.draft']);
  });

  it('keeps the thread free of push and sync controls: only the header pushes', async () => {
    await mountFailed({ failure: 'run', threadId: 'PRRT_thread_log_redact' });

    const pushed = within(comment());
    expect(pushed.getByText(/^Nothing was pushed\. The branch on origin moved/)).toBeDefined();
    expect(pushed.queryByRole('button', { name: 'Push again' })).toBeNull();
    expect(pushed.queryByRole('button', { name: 'Sync and retry' })).toBeNull();
    expect(pushed.queryByRole('button', { name: /^Push/ })).toBeNull();
  });

  it('focuses the first present thread of a selection target and keeps the set', async () => {
    await mount({ threadId: null });
    const selection = ['PRRT_thread_gone', 'PRRT_thread_error_shape', EXPANDED_THREAD_ID];

    await act(async () => {
      await useAppStore.getState().openReviewTarget({
        sessionId: SESSION.id,
        destination: { kind: 'threads', mountId: null, threadIds: selection },
      });
    });
    await settle();

    expect(focusedThread()).toBe('PRRT_thread_error_shape');
    expect(useAppStore.getState().reviewTargets[SESSION.id]).toBeNull();
    expect(useAppStore.getState().reviewSelection[SESSION.id]).toEqual(selection);
  });

  it('shows the selection bar for a batch opened from the Brief without offering to fix them again', async () => {
    await mount({ threadId: null });

    await act(async () => {
      await useAppStore.getState().openReviewTarget({
        sessionId: SESSION.id,
        destination: {
          kind: 'threads',
          mountId: null,
          threadIds: [EXPANDED_THREAD_ID, FAILED_THREAD_ID],
        },
      });
    });
    await settle();

    const bar = screen.getByRole('toolbar', { name: 'Selected comments' });
    expect(within(bar).getByText('2 selected')).toBeDefined();
    expect(within(bar).queryByRole('button', { name: /^Fix / })).toBeNull();
  });
});

describe('Review of a failed run', () => {
  it('says why, shows the last command and offers the retry choices instead of Redraft', async () => {
    await mountFailed({ failure: 'run' });

    const failed = within(comment());
    expect(failed.getByText('The provider stopped the run')).toBeDefined();
    expect(failed.getByText(/pnpm test src\/webhooks · 2 failing/)).toBeDefined();
    expect(failed.getByRole('button', { name: /^Retry/ })).toBeDefined();
    expect(failed.getByRole('button', { name: 'Start over with a new agent' })).toBeDefined();
    expect(failed.queryByRole('button', { name: 'Try another model' })).toBeNull();
    expect(failed.queryByRole('button', { name: 'Add a hint' })).toBeNull();
    expect(failed.queryByRole('button', { name: /Redraft/ })).toBeNull();
    expect(failed.getByText(/^Attempt 1/)).toBeDefined();
  });

  it('starts over with a new agent on the model the reviewer picked and keeps the earlier attempt in one line', async () => {
    const spawnAgent = vi.fn<StoreState['spawnAgent']>(async () => 'agent-retry' as AgentId);
    const setAgentConfig = vi.fn<StoreState['setAgentConfig']>(async () => undefined);
    const createResolveBatch = vi.fn<StoreState['createResolveBatch']>(async () => BATCH);
    stub({
      spawnAgent: spawnAgent,
      setAgentConfig: setAgentConfig,
      createResolveBatch: createResolveBatch,
    });
    await mountFailed({ failure: 'history' });
    act(() => {
      useAppStore.getState().setResolveQueueView({
        sessionId: SESSION.id,
        patch: {
          lastRouting: { provider: 'anthropic', model: 'claude-opus-5', effort: 'high' },
        },
      });
    });

    const failed = within(comment());
    expect(failed.getByRole('button', { name: /Attempt 1 · Sonnet 5/ })).toBeDefined();
    fireEvent.click(failed.getByRole('button', { name: 'Start over with a new agent' }));

    await waitFor(() => expect(spawnAgent).toHaveBeenCalledOnce());
    const args = spawnAgent.mock.calls[0]?.[1];
    expect(args?.model).toBe('claude-opus-5');
    expect(args?.effort).toBe('high');
    expect(await screen.findByText('Fix run started')).toBeDefined();
    expect(screen.getAllByRole('button', { name: 'Follow' })).toHaveLength(1);
  });

  it('opens the hint field and sends it with the retry to the same run', async () => {
    const spawnAgent = vi.fn<StoreState['spawnAgent']>(async () => 'agent-retry' as AgentId);
    const continueResolveThreads = vi.fn<StoreState['continueResolveThreads']>(
      async () => undefined,
    );
    stub({
      spawnAgent: spawnAgent,
      continueResolveThreads: continueResolveThreads,
      setAgentConfig: vi.fn<StoreState['setAgentConfig']>(async () => undefined),
    });
    await mountFailed({ failure: 'run' });

    fireEvent.click(within(comment()).getByRole('button', { name: 'More actions' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /Add a hint/ }));
    const field = await screen.findByRole('textbox', {
      name: 'What should the agent do differently?',
    });
    fireEvent.change(field, { target: { value: 'Use ON CONFLICT' } });
    fireEvent.click(within(comment()).getByRole('button', { name: 'Retry with the hint' }));

    await waitFor(() => expect(continueResolveThreads).toHaveBeenCalledOnce());
    expect(continueResolveThreads.mock.calls[0]?.[0]).toMatchObject({
      threadIds: [FAILED_THREAD_ID],
      hint: 'Use ON CONFLICT',
    });
    expect(spawnAgent).not.toHaveBeenCalled();
  });

  it('retries one failed comment inside the same run', async () => {
    const spawnAgent = vi.fn<StoreState['spawnAgent']>(async () => 'agent-retry' as AgentId);
    const retryCouldntFix = vi.fn<StoreState['retryCouldntFix']>(async () => undefined);
    stub({
      spawnAgent: spawnAgent,
      retryCouldntFix: retryCouldntFix,
      setAgentConfig: vi.fn<StoreState['setAgentConfig']>(async () => undefined),
    });
    await mountFailed({ failure: 'run' });

    fireEvent.click(within(comment()).getByRole('button', { name: /^Retry in this run/ }));

    await waitFor(() => expect(retryCouldntFix).toHaveBeenCalledOnce());
    expect(retryCouldntFix.mock.calls[0]?.[0]).toMatchObject({
      sessionId: SESSION.id,
      threadIds: [FAILED_THREAD_ID],
    });
    expect(spawnAgent).not.toHaveBeenCalled();
    expect(screen.queryByText(/Fix run started|Fix queued/)).toBeNull();
  });

  it('opens the model list from Try another model in the menu', async () => {
    await mountFailed({ failure: 'run' });

    fireEvent.click(within(comment()).getByRole('button', { name: 'More actions' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: /Try another model/ }));

    expect(await screen.findByRole('region', { name: 'Model for a new agent' })).toBeDefined();
  });

  it('puts Try another model, Add a hint, Reply, Skip and Open transcript in the menu', async () => {
    await mountFailed({ failure: 'run' });

    fireEvent.click(within(comment()).getByRole('button', { name: 'More actions' }));
    expect(await screen.findByRole('menuitem', { name: /Try another model/ })).toBeDefined();
    expect(screen.getByRole('menuitem', { name: /Add a hint/ })).toBeDefined();
    expect(await screen.findByRole('menuitem', { name: /Reply/ })).toBeDefined();
    expect(screen.getByRole('menuitem', { name: /Skip/ })).toBeDefined();
    expect(screen.getByRole('menuitem', { name: /Open transcript/ })).toBeDefined();
  });
});
