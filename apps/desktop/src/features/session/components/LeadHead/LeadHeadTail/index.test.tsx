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
  type StoryStore,
} from '../../../../../store/storyHarness';
import { FIXTURE_SESSION } from '../../../../auto/testing/autoViewFixtures';
import { gRootAgent, gView } from '../../../../auto/testing/runGraphFixtures';
import type { RunView } from '../../../hooks/useRunView';
import { NAMES } from '../../../../../shared/utils/names';
import { LeadHeadTail } from '.';

const SESSION = aSession({ id: FIXTURE_SESSION });
const ROOT = gRootAgent();
const LIMIT_CHIP = `[data-setting-chip="${NAMES.spendCap}"]`;

const runViewOf = ({ isAgents }: { readonly isAgents: boolean }): RunView => ({
  isAgents,
  openKey: null,
  requestIndex: null,
  storyAgentId: null,
  showChat: vi.fn(),
  showAgents: vi.fn(),
  setOpenKey: vi.fn(),
});

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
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

  it('holds a slot for the switch and the spend until the runs are read', () => {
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

    expect(screen.getAllByRole('status', { name: 'Reading' })).toHaveLength(2);
    expect(screen.queryByRole('tab', { name: 'Agents' })).toBeNull();
    expect(document.querySelector(LIMIT_CHIP)).toBeNull();
  });

  it('offers no switch and the limit setting once the read found no run', () => {
    useAppStore.setState({ autoTreeViews: { [FIXTURE_SESSION]: [] } });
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

    expect(screen.queryAllByRole('status', { name: 'Reading' })).toHaveLength(0);
    expect(screen.queryByRole('tab', { name: 'Agents' })).toBeNull();
    expect(document.querySelector(LIMIT_CHIP)).not.toBeNull();
  });
});
