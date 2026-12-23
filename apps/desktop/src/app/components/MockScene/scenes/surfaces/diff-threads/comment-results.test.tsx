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
      'diff-comment-gone',
    ]);
    for (const id of Object.keys(DIFF_THREADS_COMMENT_RESULTS_SCENES)) {
      expect(MOCK_SCENES[id]).toBeDefined();
    }
  });

  it('shows a ready fix under its comment with the answer, the change and Apply', async () => {
    mount({ id: 'diff-comment-fix-ready' });

    const block = await result();
    expect(within(block).getByText('amountMinor').tagName).toBe('STRONG');
    await waitFor(() => expect(block.textContent).toContain('const amountMinor = event.amount;'));
    for (const name of ['Apply', 'Reply', 'Discard']) {
      within(block).getByRole('button', { name });
    }
    screen.getByRole('button', { name: '1 fix ready' });
  });

  it('shows an answer with Reply and Close comment and counts it in the toolbar', async () => {
    mount({ id: 'diff-comment-answered' });

    const block = await result();
    expect(block.textContent).toContain('Nothing to change here.');
    within(block).getByRole('button', { name: 'Reply' });
    within(block).getByRole('button', { name: 'Close comment' });
    expect(within(block).queryByRole('button', { name: /^Apply/ })).toBeNull();
    screen.getByRole('button', { name: '1 answer' });
  });

  it('shows an applied comment as one line that opens the answer and the folded change', async () => {
    mount({ id: 'diff-comment-applied' });

    const line = await screen.findByRole('button', { name: /^Applied/ }, WAIT);
    expect(screen.queryByRole('group', { name: 'Result' })).toBeNull();
    fireEvent.click(line);

    const block = await result();
    expect(within(block).getByText('amountMinor')).toBeDefined();
    expect(block.textContent).not.toContain('const amountMinor = event.amount;');
    within(block).getByRole('button', { name: 'Show in diff' });
  });

  it('shows a failed fix with its reason, Retry and Reply', async () => {
    mount({ id: 'diff-comment-failed' });

    const block = await result();
    within(block).getByRole('button', { name: 'Retry' });
    within(block).getByRole('button', { name: 'Reply' });
  });

  it('shows the question of the agent under the comment', async () => {
    mount({ id: 'diff-comment-question' });

    await screen.findByText(
      /Reject in the API layer, or here before the gateway call/,
      undefined,
      WAIT,
    );
    screen.getByRole('group', { name: 'Question from the fix run' });
  });

  it('keeps a comment on screen when its line or its file left the diff', async () => {
    mount({ id: 'diff-comment-gone' });

    const gone = await screen.findByRole('region', { name: 'No longer in this diff' }, WAIT);
    within(gone).getByText('src/webhooks/retryQueue.ts');
    within(gone).getByText(/Cap the backoff at 30 seconds/);
    const outdated = await screen.findByText(/The idempotency key should include/, undefined, WAIT);
    const card = outdated.closest('article');
    expect(card).not.toBeNull();
    within(card ?? document.body).getByText('Outdated');
  });
});
