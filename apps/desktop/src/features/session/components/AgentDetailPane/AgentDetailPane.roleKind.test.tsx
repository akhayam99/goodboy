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
import { cleanup, render, screen } from '@testing-library/react';
import type { Agent } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  AUTO_SEED_ROOT,
  AUTO_SEED_SESSION,
  seedAutoSession,
} from '@goodboy/db/test-helpers/auto-seeds';
import {
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { ToastProvider } from '../../../../shared/components/Toast';
import { invokeAgentList } from '../../../workflows/workflows';
import { AgentDetailPane } from './index';

const ROLE_KINDS: ReadonlyArray<NonNullable<Agent['kind']>> = ['scout', 'reviewer', 'tester'];

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
});

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  await seedAutoSession({ db: storySqlite() });
  stubStoryInvoke({
    workflow_list: () => [],
    check_provider_budget: () => null,
  });
});

afterEach(cleanup);

describe('an agent row saved by an older release with a role kind', () => {
  it.each(ROLE_KINDS)('opens its agent page with the helper composer for %s', async (kind) => {
    await storySqlite().execute('UPDATE agents SET name = ?, kind = ? WHERE id = ?', [
      'List the ledger pages',
      kind,
      AUTO_SEED_ROOT,
    ]);
    const agents = await invokeAgentList(AUTO_SEED_SESSION);
    const agent = agents.find((one) => one.id === AUTO_SEED_ROOT);
    if (agent === undefined) {
      throw new Error('Harborline agent missing');
    }
    const session = aSession({ id: AUTO_SEED_SESSION });
    useAppStore.setState({
      sessions: [session],
      currentSessionId: AUTO_SEED_SESSION,
      selectedAgentId: { [AUTO_SEED_SESSION]: agent.id },
      sessionPhaseRuns: { [AUTO_SEED_SESSION]: agents },
    });

    render(
      <ToastProvider>
        <AgentDetailPane session={session} agent={agent} isChatActive onBack={() => undefined} />
      </ToastProvider>,
    );

    const box = await screen.findByRole('textbox', { name: /^Message/ });
    expect(box.getAttribute('placeholder')).not.toBe('Message the Lead');
    expect(screen.queryByRole('button', { name: /^Switch run/ })).toBeNull();
  });
});
