// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { brandId, type AgentId, type PrComment } from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { SESSION, seedResolveScene } from '../../../../app/components/MockScene/scenes/resolveSeed';
import { dueInsertionsOf } from '../../../chat/components/ChatView/dueInsertionsOf';
import { aView, FIXTURE_ROOT } from '../../testing/autoViewFixtures';
import { useCommentRunQuote } from '../../hooks/useCommentRunQuote';
import { useAutoChat } from '../useAutoChat';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  seedResolveScene({ expandedThreadId: null });
});

afterEach(() => {
  cleanup();
});

const BOT_BODY = [
  '_⚠️ Potential issue_ | _🟠 Major_',
  '',
  '**Round per currency \\(a value/util\\), not once for the batch.**',
  '',
  'Move the rounding into `  roundingByCurrency  ` and keep the [ledger-core docs](https://example.com/ledger-core) link.',
  '',
  'Powered by northwind-bot',
].join('\n');

const LONG_BODY =
  'Round each line by its own currency before summing, then compare the sum against the invoice total so a one cent drift in the batch is caught early, and log which currency drifted so support can read it. Keep the rounding mode the same for every currency in the batch, and add a test for the zero decimal currencies as well.';

const MID_BODY =
  'Round each line by its own currency before summing, then compare the sum with the invoice total and log which currency drifted. Keep the rounding mode the same for every currency.';

type CommentParams = {
  readonly threadId: string;
  readonly body: string;
  readonly author?: string;
  readonly line?: number;
};

const aComment = ({
  threadId,
  body,
  author = 'northwind-bot',
  line = 12,
}: CommentParams): PrComment => ({
  id: `comment-${threadId}`,
  author,
  authorAvatarUrl: null,
  body,
  createdAt: '2026-09-04T12:00:00.000Z',
  url: `https://example.com/acme/ledger-core/pull/318#${threadId}`,
  source: 'review',
  path: 'src/ledger/rounding.ts',
  line,
  threadId,
});

const seedComments = ({ comments }: { readonly comments: ReadonlyArray<PrComment> }): void => {
  useAppStore.setState((state) => {
    const github = state.sessionGithub[SESSION.id];
    if (github?.detail == null) {
      throw new Error('resolve scene has no pull request detail');
    }
    return {
      sessionGithub: {
        ...state.sessionGithub,
        [SESSION.id]: { ...github, detail: { ...github.detail, comments } },
      },
    };
  });
};

const aRunAgent = ({ threadIds }: { readonly threadIds: ReadonlyArray<string> }) =>
  anAgent({
    id: FIXTURE_ROOT,
    sessionId: SESSION.id,
    sourceKind: 'comment_run',
    sourceThreadIds: [...threadIds],
  });

const quoteOf = ({ threadIds }: { readonly threadIds: ReadonlyArray<string> }) => {
  const agent = aRunAgent({ threadIds });
  const { result } = renderHook(() => useCommentRunQuote({ sessionId: SESSION.id, agent }));
  return result.current;
};

describe('the comment quote at the top of the first Lead turn', () => {
  it('shows a bot comment rendered, without its escapes, padding or boilerplate', () => {
    seedComments({ comments: [aComment({ threadId: 'thread-bot', body: BOT_BODY })] });
    const quote = quoteOf({ threadIds: ['thread-bot'] });
    expect(quote).not.toBeNull();
    const { container } = render(<>{quote?.node}</>);

    expect(container.textContent).toContain('Round per currency (a value/util), not once');
    expect(container.textContent).not.toContain('\\(');
    const code = container.querySelector('code');
    expect(code?.textContent).toBe(' roundingByCurrency ');
    expect(container.querySelector('strong')).not.toBeNull();
    expect(container.querySelector('a')?.getAttribute('href')).toBe(
      'https://example.com/ledger-core',
    );
    expect(container.textContent).not.toContain('Potential issue');
    expect(container.textContent).not.toContain('Powered by');
    expect(container.textContent).toContain('northwind-bot');
    expect(container.textContent).toContain('rounding.ts:12');
  });

  it('keeps the backslashes of a fenced block', () => {
    const body = ['Use this pattern:', '', '```', 'const re = /\\(a\\)/;', '```'].join('\n');
    seedComments({ comments: [aComment({ threadId: 'thread-fence', body })] });
    const { container } = render(<>{quoteOf({ threadIds: ['thread-fence'] })?.node}</>);

    expect(container.textContent).toContain('const re = /\\(a\\)/;');
  });

  it('clamps one long comment to three lines and opens it with Show more', () => {
    seedComments({ comments: [aComment({ threadId: 'thread-long', body: LONG_BODY })] });
    const { container } = render(<>{quoteOf({ threadIds: ['thread-long'] })?.node}</>);

    expect(container.querySelector('[data-clamped]')?.getAttribute('data-clamped')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Show more' }));
    expect(container.querySelector('[data-clamped]')?.getAttribute('data-clamped')).toBe('false');
    expect(screen.queryAllByRole('button', { name: 'Show less' })).toHaveLength(1);
  });

  it('fits a three line comment whole when it is alone', () => {
    seedComments({ comments: [aComment({ threadId: 'thread-mid', body: MID_BODY })] });
    render(<>{quoteOf({ threadIds: ['thread-mid'] })?.node}</>);

    expect(screen.queryAllByRole('button', { name: 'Show more' })).toHaveLength(0);
  });

  it('draws three comments as three two line quotes in one box', () => {
    const ids = ['thread-a', 'thread-b', 'thread-c'];
    seedComments({
      comments: ids.map((threadId, index) =>
        aComment({ threadId, body: MID_BODY, author: 'cascadia-dev', line: index + 1 }),
      ),
    });
    const { container } = render(<>{quoteOf({ threadIds: ids })?.node}</>);

    const boxes = container.querySelectorAll('[data-comment-run-quote]');
    expect(boxes).toHaveLength(1);
    expect(boxes[0]?.getAttribute('aria-label')).toBe('From 3 comments');
    expect(container.querySelectorAll('[data-comment-run-quote-item]')).toHaveLength(3);
    expect(screen.queryAllByRole('button', { name: 'Show more' })).toHaveLength(3);
  });

  it('draws nothing for a run that did not start from a comment, or for comments not loaded', () => {
    seedComments({ comments: [aComment({ threadId: 'thread-bot', body: BOT_BODY })] });
    const plain = anAgent({
      id: brandId<AgentId>({ value: 'agent-plain' }),
      sessionId: SESSION.id,
    });
    const { result } = renderHook(() =>
      useCommentRunQuote({ sessionId: SESSION.id, agent: plain }),
    );
    expect(result.current).toBeNull();
    expect(quoteOf({ threadIds: ['thread-missing'] })).toBeNull();
  });

  it('marks a resolved comment in the quote', () => {
    seedComments({
      comments: [{ ...aComment({ threadId: 'thread-done', body: LONG_BODY }), resolved: true }],
    });
    const { container } = render(<>{quoteOf({ threadIds: ['thread-done'] })?.node}</>);

    expect(container.textContent).toContain('Resolved on GitHub');
  });
});

describe('the quote once per run', () => {
  const SECOND_TURN_MS = Date.UTC(2026, 8, 4, 15, 0, 0);

  const chatKeysOf = ({ askTimes }: { readonly askTimes: ReadonlyArray<number> }) => {
    seedComments({ comments: [aComment({ threadId: 'thread-bot', body: BOT_BODY })] });
    const agent = aRunAgent({ threadIds: ['thread-bot'] });
    act(() => {
      useAppStore.setState({
        autoTreeViews: { [SESSION.id]: [aView({ askTimes: [...askTimes] })] },
        sessionPhaseRuns: { [SESSION.id]: [agent] },
        loadAutoTrees: async () => undefined,
      });
    });
    const { result } = renderHook(() => useAutoChat({ session: SESSION, agent }));
    return result.current.insertions ?? [];
  };

  it('is one insertion above the first user message of the run', () => {
    const insertions = chatKeysOf({ askTimes: [SECOND_TURN_MS - 1000] });
    const quotes = insertions.filter((insertion) => insertion.key.startsWith('comment-run-quote-'));

    expect(quotes).toHaveLength(1);
    expect(quotes[0]?.beforeMs).toBe(0);
    expect(
      dueInsertionsOf({ insertions, placed: new Set(), beforeMs: SECOND_TURN_MS - 1000 }),
    ).toContain(quotes[0]);
  });

  it('is not drawn again for the turns after a resume', () => {
    const insertions = chatKeysOf({ askTimes: [SECOND_TURN_MS - 1000, SECOND_TURN_MS] });
    const quote = insertions.find((insertion) => insertion.key.startsWith('comment-run-quote-'));
    expect(quote).toBeDefined();
    const placed = new Set<string>();

    const first = dueInsertionsOf({ insertions, placed, beforeMs: SECOND_TURN_MS - 1000 });
    for (const insertion of first) {
      placed.add(insertion.key);
    }
    const resumed = dueInsertionsOf({ insertions, placed, beforeMs: SECOND_TURN_MS });

    expect(first).toContain(quote);
    expect(resumed).not.toContain(quote);
  });
});
