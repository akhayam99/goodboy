// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { act, cleanup, render, screen, within } from '@testing-library/react';
import type { ProviderId } from '@goodboy/types';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  storySpies,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { LeadChatFromStore } from '../../../../../features/auto/testing/LeadChatFromStore';
import { sceneInvoke } from '../../../../../test/sceneInvoke';
import { STORY_CAST, type StoryPart } from '../../scenes/story/storyCast';
import { STORY_CHANGE, STORY_PLAN, STORY_QUESTION } from '../../scenes/story/storyContent';
import { storyIpcAnswer } from '../../scenes/story/storyIpc';
import { STORY_SESSION_ID } from '../../scenes/story/storySessionId';
import { STORY_ROOT_ID, seedStoryWorld } from '../../scenes/story/storyWorld';
import type { DemoHint } from '../hints/demoHintTypes';
import { RUN_HINTS } from '../hints/runHints';
import { APPROVAL_PREFIX } from './approvalPrefix';
import { demoRuns } from './demoRunRegistry';
import { installStoryFlow } from './installStoryFlow';

const STEP_MS = 100;

type ArgsParams = {
  readonly args: unknown;
};

const recordOf = ({ args }: ArgsParams): Record<string, unknown> =>
  typeof args === 'object' && args !== null ? Object.fromEntries(Object.entries(args)) : {};

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  storySpies.tauriInvoke.mockImplementation((command, args) => {
    const answer = storyIpcAnswer({ command: String(command), payload: recordOf({ args }) });
    return answer === undefined
      ? sceneInvoke({ command: String(command), args })
      : Promise.resolve(answer);
  });
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
  seedStoryWorld({ stage: 'asking' });
  installStoryFlow({ store });
});

afterEach(() => {
  cleanup();
  demoRuns.cancelAll();
  vi.useRealTimers();
});

const treeOf = () => store.getState().autoTreeViews[STORY_SESSION_ID]?.[0];

const planOf = () => treeOf()?.artifacts[0];

type PartParams = {
  readonly part: StoryPart;
};

const delegationOf = ({ part }: PartParams) =>
  treeOf()?.delegations.find(
    (entry) =>
      entry.childAgentId === STORY_CAST[part].id &&
      (entry.reviseOf !== null) === (part === 'revise'),
  );

type HintParams = {
  readonly id: string;
};

const hintOf = ({ id }: HintParams): DemoHint => {
  const hint = RUN_HINTS.find((entry) => entry.id === id);
  if (hint === undefined) {
    throw new Error(`no step ${id}`);
  }
  return hint;
};

const isDone = ({ id }: HintParams): boolean => {
  const state = store.getState();
  return hintOf({ id }).doneWhen({ state, start: state, root: document, isAnchorClicked: true });
};

type PlayParams = HintParams & {
  readonly onStep?: () => void;
};

const playUntilDone = async ({ id, onStep }: PlayParams): Promise<void> => {
  const { limitMs } = hintOf({ id });
  let elapsed = 0;
  while (!isDone({ id }) && elapsed < limitMs) {
    onStep?.();
    await act(async () => {
      vi.advanceTimersByTime(STEP_MS);
    });
    elapsed += STEP_MS;
  }
  expect(isDone({ id }), `${id} is done within ${limitMs} ms`).toBe(true);
};

const answer = async (): Promise<void> => {
  const [question] = store.getState().sessionOpenQuestions[STORY_SESSION_ID] ?? [];
  if (question === undefined) {
    throw new Error('no question');
  }
  await act(async () => {
    await store
      .getState()
      .answerOpenQuestions(
        STORY_SESSION_ID,
        [{ id: question.id, text: question.text, answer: STORY_QUESTION.recommended }],
        STORY_ROOT_ID,
      );
  });
};

type SayParams = {
  readonly content: string;
};

const say = async ({ content }: SayParams): Promise<void> => {
  await act(async () => {
    await store
      .getState()
      .sendTurn({ sessionId: STORY_SESSION_ID, agentId: STORY_ROOT_ID, content });
  });
};

const showChat = (): void => {
  const lead = (store.getState().sessionPhaseRuns[STORY_SESSION_ID] ?? []).find(
    (agent) => agent.id === STORY_ROOT_ID,
  );
  if (lead === undefined) {
    throw new Error('no Lead');
  }
  render(
    <LeadChatFromStore
      sessionId={STORY_SESSION_ID}
      rootAgent={lead}
      onOpenArtifact={() => undefined}
    />,
  );
};

const approveButton = () => screen.queryByRole('button', { name: /Approve and build/ });

const stepsOfCard = ({ name }: { readonly name: string }): ReadonlyArray<string | null> =>
  within(screen.getByRole('group', { name }))
    .getAllByRole('listitem')
    .map((row) => row.textContent);

describe('the run of the story', () => {
  it('answers, changes the plan and approves it, each inside its limit', async () => {
    showChat();
    await answer();
    await playUntilDone({ id: 'answer' });
    expect(stepsOfCard({ name: 'Approve the plan?' })).toHaveLength(3);
    expect(store.getState().agentDraft[STORY_ROOT_ID]).toBe(STORY_CHANGE);
    expect(store.getState().agentTurnState[STORY_ROOT_ID]?.kind).toBe('idle');

    await say({ content: STORY_CHANGE });
    expect(store.getState().agentDraft[STORY_ROOT_ID] ?? '').toBe('');
    await playUntilDone({
      id: 'change-plan',
      onStep: () => {
        if (planOf()?.revision === 1) {
          expect(approveButton()).toBeNull();
        }
      },
    });
    const steps = stepsOfCard({ name: 'Approve plan 2?' });
    expect(steps).toHaveLength(4);
    expect(steps[3]).toContain(STORY_PLAN.added.title);
    expect(steps.map((step) => step?.endsWith('New'))).toEqual([false, false, false, true]);

    await say({ content: `${APPROVAL_PREFIX}2.` });
    await playUntilDone({ id: 'approve-plan' });
    expect(planOf()?.artifact).toMatchObject({ approvalState: 'approved', approvedRevision: 2 });
    screen.getByRole('group', { name: 'Open the pull request?' });
  });

  it('holds plan 1 while the Lead reads you, then says the Planner works on plan 2', async () => {
    showChat();
    await answer();
    await playUntilDone({ id: 'answer' });
    await say({ content: STORY_CHANGE });

    expect(treeOf()?.sentChange).toMatchObject({ revision: 1, isChange: false });
    screen.getByText('The Lead reads your message');
    await act(async () => {
      vi.advanceTimersByTime(1600);
    });
    expect(treeOf()?.sentChange).toBeNull();
    expect(delegationOf({ part: 'revise' })).toMatchObject({ state: 'running', baseRevision: 1 });
    screen.getByText('The Planner works on plan 2');
  });

  it('writes no plan 2 when the visitor leaves during the hold', async () => {
    await answer();
    await playUntilDone({ id: 'answer' });
    await say({ content: STORY_CHANGE });
    demoRuns.cancelAll();
    await act(async () => {
      vi.advanceTimersByTime(20_000);
    });

    expect(planOf()?.revision).toBe(1);
  });

  it.each<readonly [ProviderId, ProviderId]>([
    ['anthropic', 'codex'],
    ['codex', 'anthropic'],
  ])('works with %s first and moves the Scout to %s at the limit', async (first, next) => {
    store.setState((state) => ({
      sessions: state.sessions.map((session) => ({
        ...session,
        providerPreference: { ...session.providerPreference, defaultProvider: first },
      })),
    }));
    await answer();
    await playUntilDone({ id: 'answer' });
    await say({ content: `${APPROVAL_PREFIX}1.` });
    await playUntilDone({ id: 'approve-plan' });

    expect(delegationOf({ part: 'planner' })?.routing['provider']).toBe(first);
    expect(delegationOf({ part: 'implementer' })?.routing['provider']).toBe(first);
    expect(delegationOf({ part: 'scout' })?.routing).toMatchObject({
      provider: next,
      failovers: [expect.stringContaining('out of quota')],
    });
    expect(delegationOf({ part: 'scout' })?.target).toEqual({ mountName: 'ledger-core' });
    expect(
      (treeOf()?.delegations ?? []).filter((entry) => entry.role === 'implementer'),
    ).toHaveLength(1);
  });
});
