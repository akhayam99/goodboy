// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
} from '../../../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../../../test/fakeResizeObserver';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import { installBackends } from '../../../../../installBackends';
import { mockRuntime } from '../../../installMockRuntime';
import { MOCK_SCENES } from '../../../registry';
import { DIFF_THREADS_COMMENT_RESULTS_SCENES } from './comment-results';

type SceneId = keyof typeof DIFF_THREADS_COMMENT_RESULTS_SCENES;

type MountParams = {
  readonly id: SceneId;
};

const WAIT = { timeout: 20_000 };

beforeAll(async () => {
  installFakeResizeObserver();
  Element.prototype.scrollIntoView = vi.fn();
  installBackends(mockRuntime());
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  clearSceneInvoke();
  storySpies.tauriInvoke.mockImplementation((command, args) => {
    if (typeof command !== 'string') {
      throw new Error('The scene command must be a string.');
    }
    return sceneInvoke({ command, args });
  });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const mount = ({ id }: MountParams): void => {
  const Scene = DIFF_THREADS_COMMENT_RESULTS_SCENES[id];
  render(<Scene />);
};

const result = (): Promise<HTMLElement> => screen.findByRole('group', { name: 'Result' }, WAIT);

describe('the comment result scenes on the diff', () => {
  it('registers one scene for each state', () => {
    expect(Object.keys(DIFF_THREADS_COMMENT_RESULTS_SCENES)).toEqual([
      'diff-comment-fix-ready',
      'diff-comment-answered',
      'diff-comment-applied',
      'diff-comment-failed',
      'diff-comment-question',
      'diff-comment-at-work',
      'diff-comment-waits',
      'diff-file-new-since',
      'diff-comment-gone',
    ]);
    for (const id of Object.keys(DIFF_THREADS_COMMENT_RESULTS_SCENES)) {
      expect(MOCK_SCENES[id]).toBeDefined();
    }
  });

  it('shows a ready fix under its comment with the answer, the change and Apply', async () => {
    mount({ id: 'diff-comment-fix-ready' });

    const block = await result();
    screen.getByText(/Say which event failed before this rethrows/);
    expect(within(block).getByText('warn').tagName).toBe('STRONG');
    await waitFor(() => expect(block.textContent).toContain("log.warn('webhook credit failed', {"));
    expect(document.body.textContent).not.toContain('amountMinor');
    for (const name of ['Apply', 'Reply', 'Discard']) {
      within(block).getByRole('button', { name });
    }
  });

  it('shows an answer with Reply and Close comment', async () => {
    mount({ id: 'diff-comment-answered' });

    const block = await result();
    expect(block.textContent).toContain('Nothing to change here.');
    within(block).getByRole('button', { name: 'Reply' });
    within(block).getByRole('button', { name: 'Close comment' });
    expect(within(block).queryByRole('button', { name: /^Apply/ })).toBeNull();
  });

  it('shows an applied comment as one line that opens the answer and the lines it changed', async () => {
    mount({ id: 'diff-comment-applied' });

    const line = await screen.findByRole('button', { name: /^Applied/ }, WAIT);
    expect(screen.queryByRole('group', { name: 'Result' })).toBeNull();
    fireEvent.click(line);

    const block = await result();
    within(block).getByText('warn');
    await waitFor(() => expect(block.textContent).toContain("log.warn('webhook credit failed', {"));
    expect(block.textContent).not.toContain("This change can't be shown right now.");
    expect(within(block).queryByRole('button', { name: 'Show in diff' })).toBeNull();
    expect(within(block).queryByRole('button', { name: /Open in Changes/ })).toBeNull();
  });

  it('keeps its backend for a reader who opens the applied comment later', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    mount({ id: 'diff-comment-applied' });

    await screen.findByRole('button', { name: /^Applied/ }, WAIT);
    vi.advanceTimersByTime(5_000);
    expect(Reflect.has(window, '__TAURI_INTERNALS__')).toBe(true);
    vi.useRealTimers();
  });

  it('asks a question about the comment it sits under, with a field named Your answer', async () => {
    mount({ id: 'diff-comment-question' });

    await screen.findByText(
      /A replayed event should not look like a fresh credit/,
      undefined,
      WAIT,
    );
    const card = within(screen.getByRole('group', { name: 'Question from the fix run' }));
    card.getByText(/or answer 409 so the processor stops retrying/);
    card.getByRole('textbox', { name: 'Your answer' });
  });

  it('shows a failed fix with its reason, Retry and Reply', async () => {
    mount({ id: 'diff-comment-failed' });

    const block = await result();
    screen.getByText(/Wrap this transaction in the shared retry helper/);
    expect(screen.getAllByText('The agent stopped before it finished')).toHaveLength(1);
    expect(document.body.textContent).not.toContain('No reason was recorded');
    within(block).getByRole('button', { name: 'Retry' });
    within(block).getByRole('button', { name: 'Reply' });
    within(block).getByRole('button', { name: 'Open transcript' });
  });

  it('says who works on a comment and what it does, with Stop and no second Fix', async () => {
    mount({ id: 'diff-comment-at-work' });

    await screen.findByText(/Writes the event id into the warning/, undefined, WAIT);
    const card = within(screen.getByRole('article', { name: /^Comment from You/ }));
    card.getByText(/^\d+m/, { selector: '.tabular-nums' });
    card.getByRole('button', { name: 'Stop' });
    for (const name of ['Fix', 'Edit', 'Delete']) {
      expect(card.queryByRole('button', { name })).toBeNull();
    }
  });

  it('says a waiting fix goes next, and lets the person take it back', async () => {
    mount({ id: 'diff-comment-waits' });

    await screen.findByText('Goes next, after the fix that runs now', undefined, WAIT);
    screen.getByRole('button', { name: 'Take back' });
  });

  it('opens a file that changed since you viewed it on the new lines only', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    mount({ id: 'diff-file-new-since' });

    await screen.findByText('New since you looked, 12m ago', undefined, WAIT);
    const file = within(screen.getByRole('region', { name: 'src/webhooks/applyWebhook.ts' }));
    expect(file.getAllByRole('row')).toHaveLength(8);
    fireEvent.click(file.getByRole('button', { name: 'Show the whole change' }));
    expect(file.getAllByRole('row').length).toBeGreaterThan(20);
    vi.unstubAllGlobals();
  });

  it('keeps a comment on screen when its line or its file left the diff', async () => {
    mount({ id: 'diff-comment-gone' });

    const gone = await screen.findByRole(
      'region',
      { name: 'Comments on files that are gone' },
      WAIT,
    );
    fireEvent.click(within(gone).getByRole('button', { name: 'Show' }));
    within(gone).getByText('src/webhooks/retryQueue.ts');
    within(gone).getByText(/Cap the backoff at 30 seconds/);
    screen.getByText('1 comment on lines that are gone');
    fireEvent.click(screen.getByRole('button', { name: 'Show' }));
    screen.getByText(/The idempotency key should include/);
  });
});
