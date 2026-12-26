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
import { SESSION, seedResolveScene } from '../../../../app/components/MockScene/scenes/resolveSeed';
import {
  BULK_LAUNCH_THREAD_IDS,
  seedBulkScene,
  type BulkStage,
} from '../../../../app/components/MockScene/scenes/bulkSeed';
import { ResolveBulkScene } from '../../../../app/components/MockScene/scenes/ResolveBulkScene';
import { BranchPage } from '../../../branch/components/BranchPage';
import { DrawerHost } from '../../../../app/components/DrawerHost';
import { eligibleReviewThreadCount } from '../../../suggestions/eligibleThreads';
import { requestReview } from '../../../review/reviewRequest';
import { isFixableThread } from '../../fixableComments';
import { landingLiveKey } from '../../../chat/reveal/landingLiveKey';
import { liveTextRegistry } from '../../../chat/reveal/liveTextRegistry';

type StoreState = ReturnType<StoryStore['getState']>;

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

const withoutQuestions = (): void => {
  const queue = (useAppStore.getState().sessionResolveQueueItems[SESSION.id] ?? []).filter(
    (entry) => entry.thread.stage !== 'asking',
  );
  useAppStore.setState({
    sessionResolveQueueItems: { [SESSION.id]: queue },
    sessionResolveThreads: { [SESSION.id]: queue.map((entry) => entry.thread) },
  });
};

const mount = async ({
  stage,
  isAsking = true,
}: {
  readonly stage: BulkStage;
  readonly isAsking?: boolean;
}): Promise<void> => {
  seedBulkScene({ stage });
  if (!isAsking) {
    withoutQuestions();
  }
  render(
    <ToastProvider>
      <BranchPage session={SESSION} workingDir={null} />
      <DrawerHost />
    </ToastProvider>,
  );
  await settle();
};

const list = (): HTMLElement => screen.getByRole('navigation', { name: 'Comments' });

const undoBar = (): HTMLElement => {
  const bar = screen.getByText('5 accepted').closest<HTMLElement>('[role="status"]');
  if (bar === null) {
    throw new Error('no undo bar');
  }
  return bar;
};

type AlertParams = {
  readonly text: string;
};

const alertWith = ({ text }: AlertParams): Promise<HTMLElement> =>
  waitFor(() => {
    const alert = screen
      .getAllByRole('alert')
      .find((candidate) => candidate.textContent?.includes(text) === true);
    if (alert === undefined) {
      throw new Error(`no alert with ${text}`);
    }
    return alert;
  });
const toolbar = (): HTMLElement => {
  const bar = document.querySelector<HTMLElement>('[data-slot="review-scope-bar"]');
  if (bar === null) {
    throw new Error('no comments toolbar');
  }
  return bar;
};
const press = (key: string, code: string, init: KeyboardEventInit = {}): void => {
  fireEvent.keyDown(document.activeElement ?? list(), { key, code, ...init });
};
const focusRow = (name: RegExp): void =>
  within(list())
    .getAllByRole('button')
    .find((candidate) => name.test(candidate.textContent ?? ''))
    ?.focus();

const stubAgents = () => {
  const spawnAgent = vi.fn<StoreState['spawnAgent']>();
  const createResolveBatch = vi.fn<StoreState['createResolveBatch']>();
  stub({ spawnAgent, createResolveBatch });
  return { spawnAgent, createResolveBatch };
};

describe('the fixable set', () => {
  it('is the same from the list, the Overview and the board: open plus could not fix, never needs you', async () => {
    await mount({ stage: 'launch' });
    const state = useAppStore.getState();
    const threads = (state.sessionResolveQueueItems[SESSION.id] ?? []).map((entry) => entry.thread);

    const fromList = new Set(
      threads.filter((thread) => isFixableThread({ thread })).map((thread) => thread.threadId),
    );
    const fromDoors = eligibleReviewThreadCount({
      github: state.sessionGithub[SESSION.id] ?? null,
      rows: threads,
    });
    expect(fromList.size).toBe(9);
    expect(fromDoors).toBe(fromList.size);
    expect([...fromList].sort()).toEqual([...BULK_LAUNCH_THREAD_IDS].sort());

    focusRow(/retryPolicy\.ts/);
    press('a', 'KeyA', { ctrlKey: true });
    expect(new Set(useAppStore.getState().reviewSelection[SESSION.id])).toEqual(fromList);
  });
});

describe('Fix comments', () => {
  it('puts one Fix comments with the count in the page header, which starts them all at once', async () => {
    const { spawnAgent, createResolveBatch } = stubAgents();
    createResolveBatch.mockImplementation(async (params) => ({
      id: 'batch-header',
      createdAt: 1,
      ...params,
    }));
    await mount({ stage: 'launch', isAsking: false });

    const header = screen.getByRole('button', { name: 'Fix 9 comments' });
    expect(header.getAttribute('data-branch-primary')).toBe('step.fixComments');
    expect(
      screen.getAllByRole('button', { name: /^Fix \d+ (?:threads?|comments?)$/ }),
    ).toHaveLength(1);
    expect(screen.queryByRole('button', { name: /^Fix \d+ open comments?/ })).toBeNull();
    expect(spawnAgent).not.toHaveBeenCalled();
    createResolveBatch.mockRejectedValueOnce(new Error('No provider is connected'));
    fireEvent.click(header);

    await waitFor(() => expect(createResolveBatch).toHaveBeenCalledTimes(1));
    expect([...(createResolveBatch.mock.calls[0]?.[0].threadIds ?? [])].sort()).toEqual(
      [...BULK_LAUNCH_THREAD_IDS].sort(),
    );
    expect(useAppStore.getState().drawer).toBeNull();
  });

  it('is replaced by the run actions once a run exists', async () => {
    await mount({ stage: 'answers' });

    expect(screen.queryByRole('button', { name: /^Fix \d+ open comments?/ })).toBeNull();
  });

  it('opens the drawer on the same set when the Overview or the board asks, never a silent launch', async () => {
    const { spawnAgent, createResolveBatch } = stubAgents();
    await mount({ stage: 'launch' });

    act(() => {
      requestReview({
        getState: useAppStore.getState,
        sessionId: SESSION.id,
        request: { kind: 'fix', threadIds: [...BULK_LAUNCH_THREAD_IDS] },
      });
    });

    await waitFor(() => expect(useAppStore.getState().drawer?.kind).toBe('fix-comments'));
    const { drawer } = useAppStore.getState();
    expect(drawer?.kind === 'fix-comments' ? drawer.payload.threadIds : []).toHaveLength(9);
    expect(spawnAgent).not.toHaveBeenCalled();
    expect(createResolveBatch).not.toHaveBeenCalled();
  });
});

describe('answers in bulk', () => {
  const answersButton = (): HTMLElement =>
    screen.getByRole('button', { name: 'Use the recommended answers (2)' });

  it('offers the recommended answers in the comments toolbar when two or more questions are open', async () => {
    await mount({ stage: 'answers' });

    const status = toolbar();
    expect(within(status).getByRole('button', { name: 'Use the recommended answers (2)' })).toBe(
      answersButton(),
    );
    expect(screen.getAllByRole('group', { name: 'Fix run actions' })).toHaveLength(1);
  });

  it('shows each question with its recommended option preselected and continues the run once with all of them', async () => {
    const { spawnAgent } = stubAgents();
    const answerQuestions = vi.fn<StoreState['answerQuestions']>(async () => undefined);
    stub({ answerQuestions });
    await mount({ stage: 'answers' });

    fireEvent.click(answersButton());

    const panel = await screen.findByRole('region', {
      name: 'Answer the questions of the fix run',
    });
    expect(within(panel).getByText('Answer 2 questions')).toBeDefined();
    const checked = within(panel)
      .getAllByRole('radio')
      .filter((radio) => radio.getAttribute('aria-checked') === 'true');
    expect(checked.map((radio) => radio.textContent)).toEqual([
      'Return 409 with the retry hintRecommended',
      'Keep the one in retryPolicy.tsRecommended',
    ]);
    expect(within(panel).getAllByRole('radio')).toHaveLength(4);

    fireEvent.click(within(panel).getByRole('radio', { name: /Return 200 and drop silently/ }));
    fireEvent.click(within(panel).getByRole('button', { name: 'Continue with 2 answers' }));

    await waitFor(() => expect(answerQuestions).toHaveBeenCalledOnce());
    expect(answerQuestions).toHaveBeenCalledWith({
      sessionId: SESSION.id,
      launchId: 'mock-bulk-launch',
      answers: [
        { threadId: 'PRRT_bulk_c1', answer: 'Return 200 and drop silently' },
        { threadId: 'PRRT_bulk_q2', answer: 'Keep the one in retryPolicy.ts' },
      ],
    });
    expect(spawnAgent).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(
        screen.queryByRole('region', { name: 'Answer the questions of the fix run' }),
      ).toBeNull(),
    );
  });

  it('drops a question out of the batch and leaves it in Needs you', async () => {
    const answerQuestions = vi.fn<StoreState['answerQuestions']>(async () => undefined);
    stub({ answerQuestions });
    await mount({ stage: 'answers' });

    fireEvent.click(answersButton());
    const panel = await screen.findByRole('region', {
      name: 'Answer the questions of the fix run',
    });
    fireEvent.click(within(panel).getAllByRole('button', { name: 'Drop' })[0] as HTMLElement);
    expect(within(panel).getByText(/Dropped from this batch/)).toBeDefined();
    fireEvent.click(within(panel).getByRole('button', { name: 'Continue with 1 answer' }));

    await waitFor(() => expect(answerQuestions).toHaveBeenCalledOnce());
    expect(answerQuestions.mock.calls[0]?.[0].answers).toEqual([
      { threadId: 'PRRT_bulk_q2', answer: 'Keep the one in retryPolicy.ts' },
    ]);
  });

  it('closes with Escape and changes nothing', async () => {
    const answerQuestions = vi.fn<StoreState['answerQuestions']>(async () => undefined);
    stub({ answerQuestions });
    await mount({ stage: 'answers' });

    fireEvent.click(answersButton());
    await screen.findByRole('region', { name: 'Answer the questions of the fix run' });
    fireEvent.keyDown(document.body, { key: 'Escape', code: 'Escape' });

    expect(
      screen.queryByRole('region', { name: 'Answer the questions of the fix run' }),
    ).toBeNull();
    expect(answerQuestions).not.toHaveBeenCalled();
  });

  it('does not offer a bulk answer for a single open question', async () => {
    seedResolveScene({ expandedThreadId: null });
    seedBulkScene({ stage: 'answers' });
    useAppStore.setState({
      sessionOpenQuestions: {
        [SESSION.id]: (useAppStore.getState().sessionOpenQuestions[SESSION.id] ?? []).slice(0, 1),
      },
    });
    render(
      <ToastProvider>
        <BranchPage session={SESSION} workingDir={null} />
        <DrawerHost />
      </ToastProvider>,
    );
    await settle();

    expect(screen.queryByRole('button', { name: /^Use the recommended answers/ })).toBeNull();
  });
});

describe('accept in bulk', () => {
  const acceptStub = () => {
    const acceptReviewComments = vi.fn<StoreState['acceptReviewComments']>(
      async ({ threadIds }) => ({
        acceptedCount: threadIds.length,
        failures: [],
      }),
    );
    stub({ acceptReviewComments });
    return acceptReviewComments;
  };

  it('keeps verbs off the group labels and applies the proposals from the selection bar', async () => {
    const acceptReviewComments = acceptStub();
    await mount({ stage: 'retry' });
    act(() => useAppStore.getState().clearReviewSelection({ sessionId: SESSION.id }));

    const needsYou = within(list()).getByRole('region', { name: 'Needs you' });
    expect(within(list()).queryAllByRole('button', { name: /^Apply \d+ fixes$/ })).toHaveLength(0);
    for (const box of within(needsYou).getAllByRole('checkbox')) {
      fireEvent.click(box);
    }
    const bar = await screen.findByRole('toolbar', { name: 'Selected comments' });
    fireEvent.click(await within(bar).findByRole('button', { name: 'Apply 7 fixes' }));

    await waitFor(() => expect(acceptReviewComments).toHaveBeenCalledOnce());
    expect(acceptReviewComments.mock.calls[0]?.[0].threadIds).toHaveLength(7);
    expect(acceptReviewComments.mock.calls[0]?.[0].threadIds).not.toContain('PRRT_bulk_f1');
  });

  it('says Apply 3 fixes in the selection bar when three ready rows are selected, with Fix left out', async () => {
    const acceptReviewComments = acceptStub();
    await mount({ stage: 'review' });

    const bar = screen.getByRole('toolbar', { name: 'Selected comments' });
    expect(within(bar).getByText('3 selected')).toBeDefined();
    expect(within(bar).queryByRole('button', { name: /^Fix \d/ })).toBeNull();
    fireEvent.click(within(bar).getByRole('button', { name: 'Apply 3 fixes' }));

    await waitFor(() => expect(acceptReviewComments).toHaveBeenCalledOnce());
    expect(acceptReviewComments.mock.calls[0]?.[0].threadIds).toEqual([
      'PRRT_bulk_r1',
      'PRRT_bulk_r2',
      'PRRT_bulk_r3',
    ]);
  });

  it('shows the undo bar for the last bulk accept and undoes it from the bar', async () => {
    const undoReviewAccepts = vi.fn<StoreState['undoReviewAccepts']>(async () => true);
    stub({ undoReviewAccepts });
    await mount({ stage: 'accepted' });

    fireEvent.click(within(undoBar()).getByRole('button', { name: /^Undo/ }));

    await waitFor(() => expect(undoReviewAccepts).toHaveBeenCalledWith({ sessionId: SESSION.id }));
  });

  it('keeps Undo busy while it undoes and names a failed undo', async () => {
    let fail: (error: Error) => void = () => undefined;
    const undoReviewAccepts = vi.fn<StoreState['undoReviewAccepts']>(
      () =>
        new Promise<boolean>((_resolve, reject) => {
          fail = reject;
        }),
    );
    stub({ undoReviewAccepts });
    await mount({ stage: 'accepted' });

    const undo = within(undoBar()).getByRole('button', { name: /^Undo/ });
    fireEvent.click(undo);
    await waitFor(() => expect(undo.getAttribute('aria-busy')).toBe('true'));
    fireEvent.click(undo);
    expect(undoReviewAccepts).toHaveBeenCalledOnce();

    fail(new Error('The thread is locked'));
    const alert = await alertWith({ text: "Couldn't undo the accept" });
    expect(alert.textContent).toContain("Couldn't undo the accept");
    expect(alert.textContent).toContain('The thread is locked');
    screen.getByText('5 accepted');
  });

  it('keeps accepted comments under Done, as Fixed, until they are pushed', async () => {
    await mount({ stage: 'accepted' });

    const ready = within(list()).getByRole('region', { name: 'Done' });
    expect(within(ready).getAllByRole('listitem')).toHaveLength(5);
    expect(
      Array.from(ready.querySelectorAll('[data-item-work-word]')).map((word) => word.textContent),
    ).toEqual(Array(5).fill('Applied, not pushed'));
    expect(within(ready).getAllByRole('button', { name: /^Open in Changes of / })).toHaveLength(5);
    expect(within(ready).queryByText('Accepted')).toBeNull();
    expect(within(ready).queryByRole('button', { name: /^Apply \d+ fixes$/ })).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: /^Resolved/ }));
    const done = within(list()).getByRole('region', { name: 'Done' });
    expect(within(done).queryByText('Accepted')).toBeNull();
    expect(within(done).getAllByRole('listitem')).toHaveLength(3);
    expect(within(done).queryByRole('heading')).toBeNull();
  });

  it('gives the list room under the last row for as tall a selection bar as it shows', async () => {
    const observers: Array<(entries: ReadonlyArray<{ contentRect: { height: number } }>) => void> =
      [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(
          callback: (entries: ReadonlyArray<{ contentRect: { height: number } }>) => void,
        ) {
          observers.push(callback);
        }
        observe = (): void => undefined;
        disconnect = (): void => undefined;
      },
    );
    await mount({ stage: 'review' });

    expect(screen.getByTestId('review-list-clearance').style.height).toBe('0px');
    act(() => {
      for (const notify of observers) {
        notify([{ contentRect: { height: 120 } }]);
      }
    });

    expect(Number.parseInt(screen.getByTestId('review-list-clearance').style.height, 10)).toBe(144);
    vi.unstubAllGlobals();
  });

  it('shows no undo bar once the accepted comments are no longer undoable', async () => {
    await mount({ stage: 'review' });
    useAppStore.getState().clearReviewSelection({ sessionId: SESSION.id });
    act(() => {
      useAppStore.setState({
        reviewBulkAccepts: {
          [SESSION.id]: { operationId: 'stale', itemIds: ['mock-bulk-item-r1'] },
        },
      });
    });

    expect(screen.queryByText(/ accepted$/)).toBeNull();
  });

  it('names what it could not accept instead of failing silently', async () => {
    const acceptReviewComments = vi.fn<StoreState['acceptReviewComments']>(async () => ({
      acceptedCount: 4,
      failures: [
        { threadId: 'PRRT_bulk_r5', message: 'This fix collides with one accepted before it' },
      ],
    }));
    stub({ acceptReviewComments });
    await mount({ stage: 'retry' });
    act(() => useAppStore.getState().clearReviewSelection({ sessionId: SESSION.id }));

    const needsYou = within(list()).getByRole('region', { name: 'Needs you' });
    for (const box of within(needsYou).getAllByRole('checkbox')) {
      fireEvent.click(box);
    }
    const bar = await screen.findByRole('toolbar', { name: 'Selected comments' });
    fireEvent.click(await within(bar).findByRole('button', { name: 'Apply 7 fixes' }));

    const alert = await alertWith({ text: '1 comment not accepted' });
    expect(alert.textContent).toContain('collides with one accepted before it');
  });
});

describe('bulk scenes', () => {
  it('shows the Fix comments drawer on the fixable set and the answers panel on the open questions', async () => {
    render(
      <ToastProvider>
        <ResolveBulkScene stage="launch" />
      </ToastProvider>,
    );
    const launch = await screen.findByRole('region', { name: 'Fix comments' });
    expect(within(launch).getAllByRole('checkbox').length).toBeGreaterThanOrEqual(9);
    expect(within(launch).getByRole('button', { name: 'Start fix for 9' })).toBeDefined();
    cleanup();

    render(
      <ToastProvider>
        <ResolveBulkScene stage="answers" />
      </ToastProvider>,
    );
    const answers = await screen.findByRole('region', {
      name: 'Answer the questions of the fix run',
    });
    expect(within(answers).getByText('Answer 2 questions')).toBeDefined();
  });
});

describe('retry in bulk', () => {
  it('retries every comment that could not be fixed in the same run and starts no agent', async () => {
    const { spawnAgent } = stubAgents();
    const retryCouldntFix = vi.fn<StoreState['retryCouldntFix']>(async () => undefined);
    stub({ retryCouldntFix });
    await mount({ stage: 'retry' });

    fireEvent.click(within(toolbar()).getByRole('button', { name: 'Retry 1 failed' }));

    await waitFor(() => expect(retryCouldntFix).toHaveBeenCalledOnce());
    expect(retryCouldntFix).toHaveBeenCalledWith({
      sessionId: SESSION.id,
      launchId: 'mock-bulk-launch',
      threadIds: ['PRRT_bulk_f1'],
    });
    expect(spawnAgent).not.toHaveBeenCalled();
  });

  it('is absent when nothing could not be fixed', async () => {
    await mount({ stage: 'answers' });

    expect(screen.queryByRole('button', { name: /^Retry \d+ failed/ })).toBeNull();
  });
});

describe('the questions of a fix run landing while the answers panel is open', () => {
  const openPanel = async (): Promise<HTMLElement> => {
    await mount({ stage: 'answers' });
    fireEvent.click(screen.getByRole('button', { name: 'Use the recommended answers (2)' }));
    return screen.findByRole('region', { name: 'Answer the questions of the fix run' });
  };

  beforeEach(() => {
    liveTextRegistry.clear();
  });

  it('fades in the question its thread just wrote', async () => {
    liveTextRegistry.mark({
      runId: landingLiveKey({ scope: 'resolve-thread', id: 'PRRT_bulk_q2' }),
    });

    const panel = await openPanel();

    expect(panel.querySelectorAll('[data-fresh]')).toHaveLength(1);
  });

  it('shows loaded questions whole', async () => {
    const panel = await openPanel();

    expect(panel.querySelector('[data-fresh]')).toBeNull();
  });
});
