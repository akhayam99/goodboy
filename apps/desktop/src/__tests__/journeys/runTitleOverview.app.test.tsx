// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', () => ({
  listen: vi.fn(async () => () => undefined),
  emit: vi.fn(async () => undefined),
}));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn() }));

import { describe, expect, it, vi } from 'vitest';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type OpenQuestion,
  type OpenQuestionId,
  type SessionId,
} from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import { sessionPlace } from '../../store/slices/navigation/place';
import { captureLocation } from '../../store/slices/navigation/captureLocation';
import {
  WAIT,
  boot,
  click,
  installNavigationHooks,
  openBranchFiles,
  installStoryBridge,
  pressBoardKey,
  settle,
  useAppStore,
} from '../surfaces/navigation-flows/harness';

installNavigationHooks();
installStoryBridge();

const LEAD = brandId<AgentId>({ value: 'agent-lead-payments-api' });
const SECOND_LEAD = brandId<AgentId>({ value: 'agent-lead-notify-relay' });
const WAITING = brandId<AgentId>({ value: 'agent-waiting-ledger-core' });
const QUESTION_ID = brandId<OpenQuestionId>({ value: 'question-retry-window' });
const QUESTION_TEXT = 'Keep the notify-relay retry window at five minutes?';
const ASKED_AT = brandId<IsoDateTime>({ value: '2026-10-05T09:00:00.000Z' });

type SeedParams = {
  readonly sessionId: SessionId;
};

const seedLeads = ({ sessionId }: SeedParams): void => {
  const lead = anAgent({
    id: LEAD,
    sessionId,
    kind: 'auto',
    name: 'Release checks for payments-api',
    status: 'completed',
  });
  const second = anAgent({
    id: SECOND_LEAD,
    sessionId,
    kind: 'auto',
    name: 'Triage notify-relay alerts',
    status: 'completed',
  });
  act(() => {
    useAppStore.setState((state) => ({
      sessionPhaseRuns: {
        ...state.sessionPhaseRuns,
        [sessionId]: [...(state.sessionPhaseRuns[sessionId] ?? []), second, lead],
      },
      agentKindOverride: { ...state.agentKindOverride, [LEAD]: 'auto', [SECOND_LEAD]: 'auto' },
    }));
  });
};

const seedWaitingAgent = ({ sessionId }: SeedParams): void => {
  const waiting = anAgent({
    id: WAITING,
    sessionId,
    name: 'Retry window for ledger-core',
    status: 'running',
  });
  const question: OpenQuestion = {
    id: QUESTION_ID,
    sessionId,
    text: QUESTION_TEXT,
    suggestedAnswers: ['Keep five minutes', 'Drop to one minute'],
    isBlocking: true,
    userAnswer: null,
    status: 'open',
    createdAt: ASKED_AT,
    createdByAgentId: WAITING,
  };
  act(() => {
    useAppStore.setState((state) => ({
      sessionPhaseRuns: {
        ...state.sessionPhaseRuns,
        [sessionId]: [...(state.sessionPhaseRuns[sessionId] ?? []), waiting],
      },
      sessionOpenQuestions: { ...state.sessionOpenQuestions, [sessionId]: [question] },
      answerOpenQuestions: vi.fn(async () => undefined),
    }));
  });
};

const placeNow = () => captureLocation({ state: useAppStore.getState() }).place;

const selectedTab = (): string | null => {
  const tabs = screen.queryByRole('tablist', { name: 'Session pages' });
  const selected =
    tabs === null
      ? undefined
      : within(tabs)
          .getAllByRole('tab')
          .find((tab) => tab.getAttribute('aria-selected') === 'true');
  return selected === undefined ? null : (selected.textContent ?? '').replace(/\d+$/, '');
};

const leadTitle = (): HTMLElement => {
  const title = document.querySelector<HTMLElement>(
    '[data-session-head] [data-testid="overview-title"]',
  );
  if (title === null) {
    throw new Error('the run head has no session title');
  }
  return title;
};

describe('journey: from a run back to the Overview', () => {
  it('opens the Overview from the session title of a Lead opened from Runs, and Back returns to that run', async () => {
    const { sessionId } = await boot({ seed: 'pr' });
    seedLeads({ sessionId });
    act(() => {
      useAppStore.getState().navigate({ to: sessionPlace({ sessionId, lens: 'context' }) });
    });
    act(() => {
      useAppStore.getState().navigate({ to: sessionPlace({ sessionId }) });
    });
    await settle();
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    await user.click(
      within(await screen.findByRole('tablist', { name: 'Session pages' })).getByRole('tab', {
        name: /^Runs/,
      }),
    );
    await settle();
    await user.click(
      await screen.findByLabelText(/^Open Release checks for payments-api/, {}, WAIT),
    );
    await settle();
    const run = placeNow();
    const runAgentId = run.at === 'session' ? run.view.agentId : null;
    expect(runAgentId).not.toBeNull();

    await waitFor(leadTitle, WAIT);
    await user.click(leadTitle());
    await settle();

    expect(placeNow()).toEqual(sessionPlace({ sessionId }));
    expect(selectedTab()).toBe('Overview');
    expect(document.querySelector('[data-lead-page]')).toBeNull();

    act(() => useAppStore.getState().back());
    await settle();

    expect(placeNow()).toEqual(run);
    expect(document.querySelector(`[data-lead-page="${String(runAgentId)}"]`)).not.toBeNull();
  });

  it('opens the Overview from the session title of a branch page, never a rename, and Back returns to the branch', async () => {
    const { sessionId } = await boot({ seed: 'pr' });
    await openBranchFiles();
    const branch = placeNow();
    expect(branch.at === 'session' ? branch.view.target?.kind : null).toBe('branch');

    await click(await screen.findByTestId('overview-title'));

    expect(screen.queryByRole('textbox', { name: 'Session title' })).toBeNull();
    expect(placeNow()).toEqual(sessionPlace({ sessionId }));
    expect(selectedTab()).toBe('Overview');

    act(() => useAppStore.getState().back());
    await settle();

    expect(placeNow()).toEqual(branch);
  });

  it('opens the Overview from a Board card of a session with a Lead and a run', async () => {
    const { sessionId } = await boot({ seed: 'pr' });
    seedLeads({ sessionId });
    await pressBoardKey();

    const card = await waitFor(() => {
      const found = document.querySelector<HTMLElement>(`article[data-select-id="${sessionId}"]`);
      if (found === null) {
        throw new Error('the Board has no card for the session');
      }
      return found;
    }, WAIT);
    await userEvent.setup({ pointerEventsCheck: 0 }).click(card);
    await settle();

    expect(placeNow()).toEqual(sessionPlace({ sessionId }));
    expect(selectedTab()).toBe('Overview');
    expect(document.querySelector('[data-lead-page]')).toBeNull();
  });

  it('opens the Overview from a Needs you card in Running even when an agent waits', async () => {
    const { sessionId } = await boot({ seed: 'pr' });
    seedWaitingAgent({ sessionId });
    await pressBoardKey();

    const running = await screen.findByRole('group', { name: 'running' }, WAIT);
    const card = await within(running).findByRole(
      'button',
      { name: (name) => name.startsWith('Open ') && name.endsWith(QUESTION_TEXT) },
      WAIT,
    );
    await userEvent.setup({ pointerEventsCheck: 0 }).click(card);
    await settle();

    expect(placeNow()).toEqual(sessionPlace({ sessionId }));
    expect(selectedTab()).toBe('Overview');
  });
});
