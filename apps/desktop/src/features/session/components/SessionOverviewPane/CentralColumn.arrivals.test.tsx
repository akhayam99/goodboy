// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { brandId, type IsoDateTime, type OpenQuestion, type OpenQuestionId } from '@goodboy/types';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  importStore,
  resetStoryStore,
  storySpies,
  STORE_IMPORT_TIMEOUT_MS,
} from '../../../../store/storyHarness';
import { installFakeResizeObserver } from '../../../../test/fakeResizeObserver';
import { sceneInvoke, clearSceneInvoke } from '../../../../test/sceneInvoke';
import { resetWorktreeStatusCache } from '../../../../store/runtime/worktreeStatuses/cache';
import {
  COLUMN_SESSION_ID,
  seedCentralColumn,
} from '../../../../app/components/MockScene/scenes/u26/centralColumnSeed';

let useAppStore: Awaited<ReturnType<typeof importStore>>;
let CentralColumn: typeof import('./CentralColumn').CentralColumn;

beforeAll(async () => {
  installFakeResizeObserver();
  Element.prototype.scrollIntoView = vi.fn();
  useAppStore = await importStore();
  ({ CentralColumn } = await import('./CentralColumn'));
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  resetWorktreeStatusCache();
  clearSceneInvoke();
  storySpies.tauriInvoke.mockImplementation((command, args) => {
    if (typeof command !== 'string') {
      throw new Error('The scene command must be a string.');
    }
    return sceneInvoke({ command, args });
  });
});

afterEach(cleanup);

const QUESTION: OpenQuestion = {
  id: brandId<OpenQuestionId>({ value: 'oq-stuck' }),
  sessionId: COLUMN_SESSION_ID,
  text: 'Which failures should count toward a stuck delivery?',
  suggestedAnswers: ['Timeouts and 5xx answers', 'Every failed attempt'],
  isBlocking: true,
  userAnswer: null,
  status: 'open',
  createdAt: brandId<IsoDateTime>({ value: '2026-10-18T10:00:00.000Z' }),
};

const settle = async () => {
  await act(async () => {
    await Promise.resolve();
  });
};

const show = async () => {
  seedCentralColumn({ kind: 'branches' });
  useAppStore.setState({ sessionOpenQuestions: { [COLUMN_SESSION_ID]: [] } });
  const session = useAppStore
    .getState()
    .sessions.find((candidate) => candidate.id === COLUMN_SESSION_ID);
  if (session === undefined) {
    throw new Error('The seed must hold the session');
  }
  render(
    <ToastProvider>
      <CentralColumn session={session} />
    </ToastProvider>,
  );
  await settle();
};

const ask = async () => {
  act(() => {
    useAppStore.setState({ sessionOpenQuestions: { [COLUMN_SESSION_ID]: [QUESTION] } });
  });
  await settle();
};

type SectionParams = {
  readonly name: string;
};

const sectionOf = ({ name }: SectionParams): HTMLElement => screen.getByRole('region', { name });

const isAsked = (): boolean =>
  document.querySelector(`[data-needs-you-question="${QUESTION.id}"]`) !== null;

describe('what arrives while the pointer is on the page', () => {
  it('shows a question at once when nothing is pointed at', async () => {
    await show();
    await ask();

    expect(isAsked()).toBe(true);
    expect(document.querySelector('[data-overview-arrival]')).toBeNull();
  });

  it('says that a question waits instead of pushing the rows under the pointer', async () => {
    await show();
    fireEvent.pointerEnter(sectionOf({ name: 'Branches' }));
    await ask();

    expect(isAsked()).toBe(false);
    const pill = screen.getByRole('button', { name: 'A question waits for you' });
    expect(pill.closest('[role="status"]')).not.toBeNull();
  });

  it('draws the question from the pill, with the pointer still on the page', async () => {
    await show();
    fireEvent.pointerEnter(sectionOf({ name: 'Branches' }));
    await ask();

    fireEvent.click(screen.getByRole('button', { name: 'A question waits for you' }));
    await settle();

    expect(isAsked()).toBe(true);
    expect(document.querySelector('[data-overview-arrival]')).toBeNull();
  });

  it('draws the question once the pointer leaves', async () => {
    await show();
    fireEvent.pointerEnter(sectionOf({ name: 'Branches' }));
    await ask();

    fireEvent.pointerLeave(sectionOf({ name: 'Branches' }));
    await settle();

    expect(isAsked()).toBe(true);
    expect(document.querySelector('[data-overview-arrival]')).toBeNull();
  });
});
