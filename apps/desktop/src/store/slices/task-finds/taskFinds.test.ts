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
});
