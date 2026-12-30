// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { aSession } from '@goodboy/types/testing';
import {
  brandId,
  type MountId,
  type PullRequestState,
  type VoiceFocusRef,
  type VoiceTurnItem,
} from '@goodboy/types';
import {
  importStore,
  openStorySqlite,
  storySqlite,
  resetStoryStore,
  stubStoryInvoke,
  voiceTestKit,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../store/storyHarness';
import { resolveArgsDouble } from '../../../../test/storyHarness/resolveArgsDouble';
import { linearTaskOf } from '../../../../test/storyHarness/linearTaskOf';
import { aMountGithub } from '../../../../store/slices/github/testing/aMountGithub';
import { seedMeetingText } from '../../../../../../../packages/db/src/test-helpers/meeting-seeds';
import { formatDateTime } from '../../../../shared/utils/time/formatDateTime';
import type { VoicePorts } from '../../../commands/voicePorts';
import { turnEntryOf } from '../../turnEntryOf';
import { AssistantPane } from './index';

const A = aSession({ goal: 'Fix the rounding drift in the settlement export' });
const B = aSession({ goal: 'Retry the webhook in payments-api' });

const PR: PullRequestState = {
  number: 318,
  title: 'Ledger export',
  url: 'https://github.com/harborline/payments-api/pull/318',
  state: 'open',
  mergeable: true,
  checks: 'success',
  baseBranch: 'main',
  headBranch: 'feat/export',
  isDraft: false,
  reviewDecision: null,
  body: '',
  updatedAt: '2026-10-07T08:00:00Z',
};

const TASK_TITLE = 'Export settlement report as csv';

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  stubStoryInvoke({ open_privacy_settings: () => null, voice_engine_warm: () => undefined });
  await storySqlite().execute(
    'INSERT OR IGNORE INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    [A.workspaceId, 'Harborline', 'harborline', 1, 1],
  );
  store.setState({
    sessions: [A, B],
    currentSessionId: A.id,
    currentWorkspaceId: A.workspaceId,
    sessionGithub: {
      [A.id]: {
        ...aMountGithub({ mountId: brandId<MountId>({ value: 'mount-payments-api' }) }),
        pr: PR,
      },
    },
    trackerSources: {
      [A.workspaceId]: {
        linear: {
          fetchedAt: 1,
          records: [
            linearTaskOf({
              id: 'task-1',
              identifier: 'NW-7',
              title: TASK_TITLE,
              updatedAt: '2026-12-20T10:00:00.000Z',
            }),
          ],
        },
      },
    },
  });
});

afterEach(() => {
  cleanup();
});

type SeedParams = {
  readonly refs: ReadonlyArray<VoiceFocusRef>;
};

const seedAnswer = ({ refs }: SeedParams): void => {
  const items: ReadonlyArray<VoiceTurnItem> = [
    { kind: 'answer', markdown: 'Here they are.', refs, asOf: null },
  ];
  const entry = turnEntryOf({
    id: 'turn-rows',
    said: 'what is open',
    source: 'typed',
    outcome: 'Answered',
    status: 'done',
    steps: [],
    createdAt: new Date().toISOString(),
    languages: ['en'],
    items,
    place: { label: '', refs: [] },
    workspaceId: A.workspaceId,
  });
  store.setState((state) => ({
    voiceTurns: { ...state.voiceTurns, 'turn-rows': entry },
    voiceTurnIds: ['turn-rows', ...state.voiceTurnIds],
  }));
};

const rowOf = ({ kind }: { readonly kind: string }): HTMLElement => {
  const found = document.querySelector<HTMLElement>(`[data-assistant-ref="${kind}"]`);
  if (found === null) {
    throw new Error(`no ${kind} row`);
  }
  return found;
};

describe('the rows of an answer', () => {
  it('shows the state of a pull request row from the session that holds it', () => {
    seedAnswer({ refs: [{ kind: 'pullRequest', id: 'repo#318', label: 'Ledger export #318' }] });
    render(<AssistantPane onClose={() => undefined} />);

    expect(rowOf({ kind: 'pullRequest' }).textContent).toMatch(/^Ledger export #318Open · .+ ago$/);
  });

  it('shows the title only for a pull request nobody holds any more', () => {
    seedAnswer({ refs: [{ kind: 'pullRequest', id: 'repo#999', label: 'Old export #999' }] });
    render(<AssistantPane onClose={() => undefined} />);

    expect(rowOf({ kind: 'pullRequest' }).textContent).toBe('Old export #999');
  });

  it('follows the pull request when its state changes', () => {
    seedAnswer({ refs: [{ kind: 'pullRequest', id: 'repo#318', label: 'Ledger export #318' }] });
    render(<AssistantPane onClose={() => undefined} />);

    act(() =>
      store.setState((state) => ({
        sessionGithub: {
          ...state.sessionGithub,
          [A.id]: {
            ...(state.sessionGithub[A.id] ??
              aMountGithub({ mountId: brandId<MountId>({ value: 'm' }) })),
            pr: { ...PR, state: 'merged' },
          },
        },
      })),
    );

    expect(rowOf({ kind: 'pullRequest' }).textContent).toMatch(/Merged/);
  });

  it('shows the state of a task row from the tracker record', () => {
    const key = store
      .getState()
      .trackerSources[A.workspaceId]?.linear?.records.find(
        (record) => record.title === TASK_TITLE,
      )?.key;
    if (key === undefined) {
      throw new Error('the task is not seeded');
    }
    seedAnswer({ refs: [{ kind: 'task', id: key, label: TASK_TITLE }] });
    render(<AssistantPane onClose={() => undefined} />);

    expect(rowOf({ kind: 'task' }).textContent).toMatch(
      new RegExp(`^${TASK_TITLE}In Progress · .+ ago$`),
    );
  });

  it('shows the date and time of the meetings that share a name', async () => {
    const at = { first: new Date(2026, 11, 14, 9, 30).getTime(), other: Date.now() - 60_000 };
    const db = storySqlite();
    const lines = [{ text: 'Friday it is.' }];
    const weekly = { db, title: 'Harborline weekly', lines };
    await seedMeetingText({ ...weekly, id: 'before', startAt: at.first });
    await seedMeetingText({ ...weekly, id: 'after', startAt: at.first + 7 * 86_400_000 });
    await seedMeetingText({ db, id: 'planning', title: 'Planning', startAt: at.other, lines });
    await store.getState().loadMeetings();
    seedAnswer({
      refs: [
        { kind: 'meeting', id: 'before', label: 'Harborline weekly' },
        { kind: 'meeting', id: 'after', label: 'Harborline weekly' },
        { kind: 'meeting', id: 'planning', label: 'Planning' },
      ],
    });
    render(<AssistantPane onClose={() => undefined} />);

    const rows = [...document.querySelectorAll('[data-assistant-ref="meeting"]')];
    expect(rows.map((row) => row.textContent)).toEqual([
      `Harborline weekly${formatDateTime({ at: at.first })}`,
      `Harborline weekly${formatDateTime({ at: at.first + 7 * 86_400_000 })}`,
      expect.stringMatching(/^Planning.+ ago$/),
    ]);
  });

  it('shows the title only for a task that left the tracker', () => {
    seedAnswer({ refs: [{ kind: 'task', id: 'linear:gone', label: 'Gone task' }] });
    render(<AssistantPane onClose={() => undefined} />);

    expect(rowOf({ kind: 'task' }).textContent).toBe('Gone task');
  });
});

describe('a question of a plan', () => {
  it('is a message in the thread with its choices, and stays as a sentence after the pick', async () => {
    const kit = voiceTestKit({ store });
    const ports: VoicePorts = {
      ...kit.ports,
      resolveArgs: resolveArgsDouble({
        names: {},
        ambiguous: {
          webhook: {
            question: 'Which session?',
            candidates: [
              { label: 'Retry the webhook', detail: 'payments-api', value: B.id },
              { label: 'Fix the rounding drift', detail: 'ledger-core', value: A.id },
            ],
          },
        },
      }),
      understand: async () => [
        { commandId: 'test.mark', args: { sessionId: { spoken: 'webhook' } } },
      ],
    };
    await store
      .getState()
      .submitUtterance({ text: 'mark that one', language: null, source: 'typed', ports });
    render(<AssistantPane onClose={() => undefined} />);

    const message = document.querySelector<HTMLElement>('[data-voice-clarify]');
    if (message === null) {
      throw new Error('the question is not a message');
    }
    expect(message.closest('[data-testid="ask-thread"]')).not.toBeNull();
    within(message).getByText('Which session?');
    expect(within(message).getAllByRole('option')).toHaveLength(3);

    fireEvent.click(within(message).getAllByRole('option')[1] ?? message);

    await waitFor(() => expect(kit.log).toEqual([`mark:${A.id}`]));
    await waitFor(() => expect(document.querySelector('[data-voice-clarify]')).toBeNull());
    expect(document.querySelector('[data-assistant-asked]')?.textContent).toBe('Which session?');
    expect(screen.queryAllByRole('option')).toHaveLength(0);
  });
});
