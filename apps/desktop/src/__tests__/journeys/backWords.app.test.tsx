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
import {
  brandId,
  type AgentId,
  type ArtifactId,
  type IsoDateTime,
  type OpenQuestionId,
  type SessionId,
} from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import { sessionTitle } from '../../shared/utils/sessionTitle';
import { captureLocation } from '../../store/slices/navigation/captureLocation';
import {
  HOME_PLACE,
  agentPlace,
  branchPlace,
  sessionPlace,
} from '../../store/slices/navigation/place';
import type { PlaceRequest } from '../../store/slices/navigation/types';
import { pageHeadFaults } from '../../test/pageHeadFaults';
import {
  WAIT,
  boot,
  click,
  installNavigationHooks,
  installStoryBridge,
  settle,
  useAppStore,
} from '../surfaces/navigation-flows/harness';

installNavigationHooks();
installStoryBridge();

const LEAD = brandId<AgentId>({ value: 'agent-lead-back-words' });
const CHILD = brandId<AgentId>({ value: 'agent-child-back-words' });
const REPORT = brandId<ArtifactId>({ value: 'artifact-back-words' });
const AT = brandId<IsoDateTime>({ value: '2026-10-05T09:00:00.000Z' });
const LEAD_TITLE = 'Release checks for ledger-core';
const CHILD_TITLE = 'Post one credit per retry';
const REPORT_TITLE = 'Webhook retries credit once';
const LONG_SETTLE_ROUNDS = 12;

type SessionParams = {
  readonly sessionId: SessionId;
};

const seed = async (): Promise<SessionId> => {
  const { sessionId } = await boot({ seed: 'pr' });
  act(() => {
    useAppStore.setState((state) => ({
      sessionPhaseRuns: {
        ...state.sessionPhaseRuns,
        [sessionId]: [
          ...(state.sessionPhaseRuns[sessionId] ?? []),
          anAgent({ id: LEAD, sessionId, kind: 'auto', name: LEAD_TITLE, status: 'running' }),
          anAgent({
            id: CHILD,
            sessionId,
            kind: 'implementer',
            name: CHILD_TITLE,
            status: 'running',
            parentAgentId: LEAD,
          }),
        ],
      },
      agentKindOverride: { ...state.agentKindOverride, [LEAD]: 'auto' },
      sessionOpenQuestions: {
        ...state.sessionOpenQuestions,
        [sessionId]: [
          {
            id: brandId<OpenQuestionId>({ value: 'question-back-words' }),
            sessionId,
            text: 'Round the ledger-core totals per line or per invoice?',
            suggestedAnswers: ['Per line', 'Per invoice'],
            isBlocking: true,
            userAnswer: null,
            status: 'open',
            createdAt: AT,
            createdByAgentId: CHILD,
          },
        ],
      },
      sessionArtifacts: {
        ...state.sessionArtifacts,
        [sessionId]: [
          {
            id: REPORT,
            sessionId,
            agentId: CHILD,
            workflowRunId: null,
            kind: 'report',
            schemaVersion: 1,
            title: REPORT_TITLE,
            sourceFormat: 'markdown',
            sourceText: '## Summary\n\nThe handler checks the event id.\n',
            metadata: { reportType: 'session-summary' },
            status: 'active',
            revision: 1,
            sourceTurnId: null,
            createdAt: AT,
            updatedAt: AT,
            openedAt: null,
          },
        ],
      },
    }));
  });
  return sessionId;
};

const OFF_SCREEN = '.invisible, [inert], [hidden], [style*="display: none"]';

const headNow = (): HTMLElement | null =>
  [...document.querySelectorAll<HTMLElement>('[data-slot="page-head"]')]
    .filter((head) => head.closest(OFF_SCREEN) === null)
    .at(-1) ?? null;

const backWord = (): string | null =>
  headNow()?.querySelector('[data-slot="back"]')?.textContent ?? null;

const titleNow = (): string | null => headNow()?.querySelector('h1')?.textContent ?? null;

const tabNow = (): string | null => {
  const tabs = screen.queryByRole('tablist', { name: 'Session pages' });
  const selected =
    tabs === null
      ? undefined
      : within(tabs)
          .getAllByRole('tab')
          .find((tab) => tab.getAttribute('aria-selected') === 'true');
  return selected === undefined ? null : (selected.textContent ?? '').replace(/\d+$/, '');
};

type GoParams = {
  readonly to: PlaceRequest;
};

const go = async ({ to }: GoParams): Promise<void> => {
  act(() => useAppStore.getState().navigate({ to }));
  await settle(LONG_SETTLE_ROUNDS);
};

type BackParams = {
  readonly from: string;
  readonly word: string;
};

const pressBack = async ({ from, word }: BackParams): Promise<void> => {
  await waitFor(() => expect(titleNow()).toContain(from), WAIT);
  expect(backWord()).toBe(`Back to ${word}`);
  expect(pageHeadFaults({ root: document })).toEqual([]);
  const back = headNow()?.querySelector<HTMLElement>('[data-slot="back"]') ?? null;
  if (back === null) {
    throw new Error('no back button');
  }
  await click(back);
  await settle(LONG_SETTLE_ROUNDS);
};

const leadPlace = ({ sessionId }: SessionParams): PlaceRequest =>
  agentPlace({ sessionId, agentId: LEAD });

const childPlace = ({ sessionId }: SessionParams): PlaceRequest =>
  agentPlace({ sessionId, agentId: CHILD });

describe('journey: back says the page it lands on', () => {
  it('Overview, Lead, agent: back says Lead, then Overview', async () => {
    const sessionId = await seed();
    await go({ to: sessionPlace({ sessionId }) });
    await go({ to: leadPlace({ sessionId }) });
    await go({ to: childPlace({ sessionId }) });

    await pressBack({ from: CHILD_TITLE, word: 'Lead' });
    await pressBack({ from: LEAD_TITLE, word: 'Overview' });

    expect(tabNow()).toBe('Overview');
  });

  it('Branch, Runs of the branch, Lead, agent: back says Lead, then Branch, then Overview', async () => {
    const sessionId = await seed();
    const mount = useAppStore.getState().sessionProjectMounts[sessionId]?.[0];
    if (mount === undefined) {
      throw new Error('the seed has no branch');
    }
    const requestTitle = useAppStore.getState().mountGithub[mount.mountId]?.pr?.title ?? '';
    expect(requestTitle).not.toBe('');
    await go({ to: sessionPlace({ sessionId }) });
    await go({ to: branchPlace({ sessionId, mountPath: mount.worktreePath, tab: 'work' }) });
    await go({ to: leadPlace({ sessionId }) });
    await go({ to: childPlace({ sessionId }) });

    await pressBack({ from: CHILD_TITLE, word: 'Lead' });
    await pressBack({ from: LEAD_TITLE, word: 'Branch' });

    const { place } = captureLocation({ state: useAppStore.getState() });
    expect(place).toMatchObject({ view: { target: { kind: 'branch', tab: 'work' } } });
    await pressBack({ from: requestTitle, word: 'Overview' });
    expect(tabNow()).toBe('Overview');
  });

  it('Needs you on Home, agent: back says Lead, the agent that started it', async () => {
    const sessionId = await seed();
    await go({ to: HOME_PLACE });
    const session = useAppStore.getState().sessions.find((candidate) => candidate.id === sessionId);
    const title = session === undefined ? '' : sessionTitle({ session });
    await click(
      await screen.findByRole(
        'button',
        { name: (name) => name.startsWith(`Open ${title},`) },
        WAIT,
      ),
    );
    await settle(LONG_SETTLE_ROUNDS);

    await pressBack({ from: CHILD_TITLE, word: 'Lead' });

    await waitFor(() => expect(titleNow()).toContain(LEAD_TITLE), WAIT);
  });

  it('Artifacts, artifact: back says Artifacts', async () => {
    const sessionId = await seed();
    await go({ to: sessionPlace({ sessionId, lens: 'plans' }) });
    await go({
      to: sessionPlace({
        sessionId,
        lens: 'plans',
        target: { kind: 'artifact', artifactId: REPORT },
      }),
    });

    await pressBack({ from: REPORT_TITLE, word: 'Artifacts' });

    expect(tabNow()).toBe('Artifacts');
  });

  it('a provider in Spend: back says Spend', async () => {
    await seed();
    act(() =>
      useAppStore.getState().navigate({
        studio: { kind: 'impact', scope: { kind: 'provider', provider: 'anthropic' } },
      }),
    );
    await settle(LONG_SETTLE_ROUNDS);

    await pressBack({ from: 'Claude', word: 'Spend' });

    expect(useAppStore.getState().appStudio).toEqual({ kind: 'impact', scope: { kind: 'spend' } });
    expect((await screen.findByRole('tab', { name: /^Spend/ })).getAttribute('aria-selected')).toBe(
      'true',
    );
    expect(headNow()).toBeNull();
  });

  it('a restart on an agent: back says Lead, then Overview', async () => {
    const sessionId = await seed();
    const location = captureLocation({ state: useAppStore.getState() });
    await act(async () => {
      await useAppStore.getState().restoreLocation({
        location: { ...location, place: sessionPlace({ sessionId, agentId: CHILD }) },
      });
    });
    await settle(LONG_SETTLE_ROUNDS);

    await pressBack({ from: CHILD_TITLE, word: 'Lead' });
    await pressBack({ from: LEAD_TITLE, word: 'Overview' });

    expect(tabNow()).toBe('Overview');
  });
});
