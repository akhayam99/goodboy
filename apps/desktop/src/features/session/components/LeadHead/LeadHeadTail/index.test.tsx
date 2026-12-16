// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../store/storyHarness';
import { FIXTURE_SESSION } from '../../../../auto/testing/autoViewFixtures';
import { gRootAgent, gView } from '../../../../auto/testing/runGraphFixtures';
import type { RunView } from '../../../hooks/useRunView';
import { LeadHeadTail } from '.';

const SESSION = aSession({ id: FIXTURE_SESSION });
const ROOT = gRootAgent();

const runViewOf = ({ isAgents }: { readonly isAgents: boolean }): RunView => ({
  isAgents,
  openKey: null,
  requestIndex: null,
  storyAgentId: null,
  showChat: vi.fn(),
  showAgents: vi.fn(),
  setOpenKey: vi.fn(),
});

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

describe('the Lead head tail', () => {
  it('offers Chat and Agents once the run has a tree', () => {
    const runView = runViewOf({ isAgents: false });
    render(
      <LeadHeadTail
        session={SESSION}
        agent={ROOT}
        view={gView({ delegations: [] })}
        stop={null}
        runView={runView}
        onDeleted={() => undefined}
      />,
    );

    const agents = screen.getByRole('tab', { name: 'Agents' });
    expect(screen.getByRole('tab', { name: 'Chat' }).getAttribute('aria-selected')).toBe('true');
    fireEvent.click(agents);
    expect(runView.showAgents).toHaveBeenCalledTimes(1);
  });

  it('shows Agents as the selected view when the graph is open', () => {
    render(
      <LeadHeadTail
        session={SESSION}
        agent={ROOT}
        view={gView({ delegations: [] })}
        stop={null}
        runView={runViewOf({ isAgents: true })}
        onDeleted={() => undefined}
      />,
    );

    expect(screen.getByRole('tab', { name: 'Agents' }).getAttribute('aria-selected')).toBe('true');
  });

  it('offers no switch before the run has a tree', () => {
    render(
      <LeadHeadTail
        session={SESSION}
        agent={ROOT}
        view={null}
        stop={null}
        runView={runViewOf({ isAgents: false })}
        onDeleted={() => undefined}
      />,
    );

    expect(screen.queryByRole('tab', { name: 'Agents' })).toBeNull();
  });
});
