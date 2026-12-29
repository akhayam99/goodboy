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

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { knownRecordOf } from '../../../features/inbox/knownRecordOf';
import { aSentryIssue } from '../../../features/voice/tasks/testing/aSentryIssue';
import { trackerBindingsOf } from '../../../features/voice/tasks/testing/trackerBindingsOf';
import { taskAskOf } from '../../../features/voice/tasks/taskAskOf';
import { handleTableOf } from '../../../features/voice/tools/handleTableOf';
import { lookTasks } from '../../../features/voice/tools/look/untrusted/lookTasks';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  northwindFixture,
  resetStoryStore,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';

type AskParams = {
  readonly query: string;
};

let store: StoryStore;
let fx: ReturnType<typeof northwindFixture>;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  fx = northwindFixture();
  store.setState({
    ...fx.state,
    currentWorkspaceId: fx.workspace.id,
    projectSentryLinks: { [fx.workspace.id]: [] },
    workspaceIntegrations: {
      [fx.workspace.id]: trackerBindingsOf({ workspaceId: fx.workspace.id }),
    },
  });
});

const askFor = ({ query }: AskParams) => taskAskOf({ args: { query, tracker: 'sentry' } });

const load = ({ query }: AskParams) =>
  store.getState().loadTaskFind({ workspaceId: fx.workspace.id, ask: askFor({ query }) });

const held = () => store.getState().taskFinds[fx.workspace.id];

const answerWith = (issues: ReadonlyArray<ReturnType<typeof aSentryIssue>>): void =>
  stubStoryInvoke({ sentry_fetch_issues: { issues, next_cursor: null } });

describe('the finds of the task search', () => {
  it('shows an answer for the phrase that asked, never an old one for a later phrase', async () => {
    answerWith([aSentryIssue({ id: '1', title: 'Payout failed' })]);
    await load({ query: 'payout' });
    const lookAt = (now: number) =>
      lookTasks({
        state: store.getState(),
        workspaceId: fx.workspace.id,
        handles: handleTableOf(),
        ask: askFor({ query: 'payout' }),
        now,
      });

    expect(lookAt(Date.now()).total).toBe(1);
    expect(lookAt(Date.now() + 60_000)).toMatchObject({
      text: "The tasks aren't read yet. Ask again in a moment.",
    });
  });

  it('keeps the newest questions and only the records it showed', async () => {
    for (const word of ['alpha', 'bravo', 'delta', 'gamma', 'kappa', 'omega', 'sigma', 'theta']) {
      answerWith(
        Array.from({ length: 40 }, (_unused, index) =>
          aSentryIssue({ id: `${word}-${index}`, title: `${word} failed` }),
        ),
      );
      await load({ query: word });
    }

    expect(Object.keys(held()?.finds ?? {})).toHaveLength(6);
    expect(held()?.records).toHaveLength(64);
    expect(
      knownRecordOf({
        state: store.getState(),
        workspaceId: fx.workspace.id,
        recordKey: 'sentry:error:theta-0',
      })?.title,
    ).toBe('theta failed');
  });

  it('writes to the workspace that asked, also when another one is open by then', async () => {
    let release: (value: unknown) => void = () => undefined;
    stubStoryInvoke({
      sentry_fetch_issues: () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    });
    const pending = load({ query: 'payout' });
    store.setState({ currentWorkspaceId: null });
    await vi.waitFor(() => {
      release({ issues: [aSentryIssue({ id: '1', title: 'Payout failed' })], next_cursor: null });
      expect(held()?.records).toHaveLength(1);
    });
    await pending;

    expect(Object.keys(store.getState().taskFinds)).toEqual([fx.workspace.id]);
  });

  it('drops an answer that ends after a newer one to the same question', async () => {
    const releases: Array<(value: unknown) => void> = [];
    stubStoryInvoke({
      sentry_fetch_issues: () => new Promise((resolve) => releases.push(resolve)),
    });
    const older = load({ query: 'payout' });
    await vi.waitFor(() => expect(releases).toHaveLength(1));
    const newer = load({ query: 'payout' });
    await vi.waitFor(() => expect(releases).toHaveLength(2));

    releases[1]?.({ issues: [aSentryIssue({ id: '1', title: 'Payout now' })], next_cursor: null });
    await newer;
    releases[0]?.({ issues: [aSentryIssue({ id: '1', title: 'Payout old' })], next_cursor: null });
    await older;

    expect(held()?.records.map(({ title }) => title)).toEqual(['Payout now']);
  });

  it('keeps the newer version of a record that two questions return', async () => {
    answerWith([aSentryIssue({ id: '1', title: 'Payout total', status: 'resolved' })]);
    await load({ query: 'payout' });
    answerWith([
      aSentryIssue({ id: '1', title: 'Payout total', lastSeen: '2026-12-01T09:00:00.000Z' }),
    ]);
    await load({ query: 'total' });

    expect(held()?.records.map(({ stateLabel }) => stateLabel)).toEqual(['Resolved']);
  });

  it('drops the text of a task that arrives after a newer read of it', async () => {
    answerWith([aSentryIssue({ id: '1', title: 'Payout failed' })]);
    await load({ query: 'payout' });
    const recordKey = held()?.records[0]?.key ?? '';
    const releases: Array<(value: unknown) => void> = [];
    stubStoryInvoke({
      sentry_fetch_issue_detail: () => new Promise((resolve) => releases.push(resolve)),
    });
    const read = () => store.getState().loadTaskRead({ workspaceId: fx.workspace.id, recordKey });
    const detailOf = (filename: string) => ({
      title: '',
      culprit: null,
      frames: [{ filename, line_no: 1, function: null, in_app: true }],
    });
    const older = read();
    await vi.waitFor(() => expect(releases).toHaveLength(1));
    const newer = read();
    await vi.waitFor(() => expect(releases).toHaveLength(2));

    releases[1]?.(detailOf('now.ts'));
    await newer;
    releases[0]?.(detailOf('old.ts'));
    await older;

    expect(held()?.reads[recordKey]?.stack).toEqual(['now.ts:1']);
  });
});
