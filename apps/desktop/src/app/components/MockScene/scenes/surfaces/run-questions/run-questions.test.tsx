// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider } from '../../../../../../shared/components/Toast';
import { useOpenQuestions } from '../../../../../../features/context/components/QuestionsTab/useOpenQuestions';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../../../store/storyHarness';
import { MOCK_SCENES } from '../../../registry';
import { BLOCKED_MOUNT_AGENT_ID, BLOCKED_MOUNT_SESSION_ID } from '../../u30/blockedMountStepSeed';
import { U32_RUN_QUESTIONS_SCENES } from './run-questions';

const SCENE = 'u32-run-questions';
const SETTLE_MS = 2_000;
const FIRST_QUESTION_ID = 'mock-u32-rq-window';

const pendingInvoke = () => new Promise<never>(() => undefined);

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useOpenQuestions.setState({ drafts: {}, staged: [] });
  stubStoryInvoke({
    db_select: [],
    db_execute: { rowsAffected: 0 },
    worktree_status: pendingInvoke,
    worktree_remote_url: pendingInvoke,
    worktree_changed_files: pendingInvoke,
    turn_quiet: [],
  });
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

type MountParams = {
  readonly executionMode?: 'static' | 'dynamic';
};

const mount = async ({ executionMode = 'dynamic' }: MountParams = {}): Promise<HTMLElement> => {
  const Scene = U32_RUN_QUESTIONS_SCENES[SCENE];
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
  await act(async () => {
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
  });
  if (executionMode === 'static') {
    await act(async () => {
      useAppStore.setState((state) => ({
        sessions: state.sessions.map((session) => ({
          ...session,
          workflowRuns: session.workflowRuns.map((run) => ({ ...run, executionMode })),
        })),
      }));
      await vi.advanceTimersByTimeAsync(SETTLE_MS);
    });
  }
  const block = document.querySelector<HTMLElement>(
    `[data-run-open-question="${FIRST_QUESTION_ID}"]`,
  );
  if (block === null) {
    throw new Error('the run page shows no open question');
  }
  return block;
};

type ClickParams = {
  readonly node: HTMLElement;
};

const click = async ({ node }: ClickParams): Promise<void> => {
  await act(async () => {
    fireEvent.click(node);
  });
};

describe('the u32 run questions scene', () => {
  it('registers the scene for the capture', () => {
    expect(MOCK_SCENES[SCENE]).toBe(U32_RUN_QUESTIONS_SCENES[SCENE]);
  });

  it('frames the blocked step in a 680px shot with padding on an inner element', async () => {
    await mount();
    const frame = document.querySelector<HTMLElement>('[data-shot]');
    expect(frame?.style.width).toBe('680px');
    expect(frame?.style.padding).toBe('');
  });

  it.each(['dynamic', 'static'] as const)(
    'opens the three questions of a %s run as answer fields in place',
    async (executionMode) => {
      const block = await mount({ executionMode });

      expect(block.querySelectorAll('[data-open-question-row]')).toHaveLength(3);
      within(block).getByText('Should refunds older than 90 days be batched too?');
      within(block).getByText('Which batch size should refunds use?');
      expect(within(block).getAllByRole('button', { name: 'Answer' })).toHaveLength(3);
      expect(
        within(block).queryAllByRole('radio').length +
          within(block).queryAllByRole('textbox').length,
      ).toBeGreaterThan(0);
    },
  );
});
