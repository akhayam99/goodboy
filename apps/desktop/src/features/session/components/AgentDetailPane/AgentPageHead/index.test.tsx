// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render, renderHook } from '@testing-library/react';
import { brandId, type ProviderRunId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import { agentFixture } from '../../../../../__tests__/helpers/actionFixtures';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { useTurnRouting } from '../../../../../shared/hooks/useTurnRouting';
import { modelLabel } from '../../../../chat/utils/chat-constants';
import { AgentPageHead } from '.';

const CURSOR_RUN = brandId<ProviderRunId>({ value: 'run-cursor' });
const CODEX_RUN = brandId<ProviderRunId>({ value: 'run-codex' });

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

it('names the model and the provider of the turn that runs now, not the one the row was created with', () => {
  const agent = agentFixture({
    status: 'running',
    runId: CODEX_RUN,
    providerOverride: 'cursor',
    modelOverride: 'sonnet-5.5',
  });
  useAppStore.setState({
    agentRunHistory: { [agent.id]: [CURSOR_RUN, CODEX_RUN] },
    runRouting: {
      [agent.id]: {
        [CURSOR_RUN]: { provider: 'cursor', model: 'sonnet-5.5', effort: null, route: null },
        [CODEX_RUN]: { provider: 'codex', model: 'gpt-5.6-terra', effort: null, route: null },
      },
    },
  });

  render(
    <AgentPageHead
      session={aSession()}
      agent={agent}
      title={agent.name}
      state={<span>Running</span>}
      actions={null}
      place={null}
      isLead={false}
    />,
  );

  expect(document.querySelector('[data-head-model]')?.textContent).toBe('GPT-5.6 Terra on Codex');
});

it.each([
  {
    from: 'the session default',
    session: {
      providerPreference: {
        defaultProvider: 'codex' as const,
        defaultModel: 'gpt-5.6-terra',
        allowTurnOverride: true,
      },
    },
    pinned: null,
  },
  {
    from: 'the provider the session was moved to',
    session: { providerOverride: 'codex' as const },
    pinned: null,
  },
  {
    from: 'the pick made in the box',
    session: {},
    pinned: { provider: 'codex' as const, model: 'gpt-5.6-terra' },
  },
])(
  'names the model the message box will use before the first turn: $from',
  ({ session: patch, pinned }) => {
    const session = aSession(patch);
    const agent = agentFixture({ status: 'running' });
    useAppStore.setState({
      sessionPhaseRuns: { [session.id]: [agent] },
      agentProviderOverride: pinned === null ? {} : { [agent.id]: pinned.provider },
      agentModelOverride: pinned === null ? {} : { [agent.id]: pinned.model },
    });

    const box = renderHook(() => useTurnRouting({ session, agentId: agent.id })).result.current;
    const { container } = render(
      <AgentPageHead
        session={session}
        agent={agent}
        title={agent.name}
        state={<span>Running</span>}
        actions={null}
        place={null}
        isLead={false}
      />,
    );

    expect(box.effectiveProvider).toBe('codex');
    expect(container.querySelector('[data-head-model]')?.textContent).toBe(
      `${modelLabel(box.effectiveModel, box.effectiveProvider)} on Codex`,
    );
  },
);
