// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { brandId, type ProviderRunId } from '@goodboy/types';
import { agentFixture } from '../../../../../__tests__/helpers/actionFixtures';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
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
