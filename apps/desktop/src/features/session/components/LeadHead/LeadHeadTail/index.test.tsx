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
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { FIXTURE_SESSION, aPlanRow } from '../../../../auto/testing/autoViewFixtures';
import { gRootAgent, gView } from '../../../../auto/testing/runGraphFixtures';
import type { RunView } from '../../../hooks/useRunView';
import type { ConversationStop } from '../../../../../shared/types/conversationStop';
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
  folds: {},
  setOpen: vi.fn(),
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
        runView={runView}
        stop={null}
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
        runView={runViewOf({ isAgents: true })}
        stop={null}
        onDeleted={() => undefined}
      />,
    );

    expect(screen.getByRole('tab', { name: 'Agents' }).getAttribute('aria-selected')).toBe('true');
  });

  it('holds a slot for the switch until the runs are read', () => {
    render(
      <LeadHeadTail
        session={SESSION}
        agent={ROOT}
        view={null}
        runView={runViewOf({ isAgents: false })}
        stop={null}
        onDeleted={() => undefined}
      />,
    );

    expect(screen.getAllByRole('status', { name: 'Reading' })).toHaveLength(1);
    expect(screen.queryByRole('tab', { name: 'Agents' })).toBeNull();
  });

  it('offers no switch once the read found no run', () => {
    useAppStore.setState({ autoTreeViews: { [FIXTURE_SESSION]: [] } });
    render(
      <LeadHeadTail
        session={SESSION}
        agent={ROOT}
        view={null}
        runView={runViewOf({ isAgents: false })}
        stop={null}
        onDeleted={() => undefined}
      />,
    );

    expect(screen.queryAllByRole('status', { name: 'Reading' })).toHaveLength(0);
    expect(screen.queryByRole('tab', { name: 'Agents' })).toBeNull();
  });

  const STOP: ConversationStop = {
    label: 'Stop run',
    phase: 'idle',
    sentence: '',
    stop: vi.fn(),
  };

  it.each([
    { on: 'the Agents view of a live run', isAgents: true, stop: STOP, count: 1 },
    { on: 'the Chat view of a live run', isAgents: false, stop: STOP, count: 1 },
    { on: 'the Agents view of a run at rest', isAgents: true, stop: null, count: 0 },
  ])('$on: $count Stop run in the menu', async ({ isAgents, stop, count }) => {
    render(
      <LeadHeadTail
        session={SESSION}
        agent={ROOT}
        view={gView({ delegations: [] })}
        runView={runViewOf({ isAgents })}
        stop={stop}
        onDeleted={() => undefined}
      />,
    );

    vi.mocked(STOP.stop).mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'More agent actions' }));
    await screen.findByText('Reply length');
    const rows = screen.queryAllByRole('menuitem', { name: 'Stop run' });
    expect(rows).toHaveLength(count);
    for (const row of rows) {
      fireEvent.click(row);
      await waitFor(() => expect(STOP.stop).toHaveBeenCalledTimes(1));
    }
  });

  it('opens the notes and the plan from the menu, and names no plan when there is none', async () => {
    const openDrawer = vi.fn();
    useAppStore.setState({ openDrawer });
    const { rerender } = render(
      <LeadHeadTail
        session={SESSION}
        agent={ROOT}
        view={gView({ delegations: [] })}
        runView={runViewOf({ isAgents: false })}
        stop={null}
        onDeleted={() => undefined}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'More agent actions' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Notes' }));
    expect(openDrawer).toHaveBeenLastCalledWith(expect.objectContaining({ kind: 'lead-notes' }));
    fireEvent.click(screen.getByRole('button', { name: 'More agent actions' }));
    await screen.findByRole('menuitem', { name: 'Notes' });
    expect(screen.queryByRole('menuitem', { name: 'Open plan' })).toBeNull();

    rerender(
      <LeadHeadTail
        session={SESSION}
        agent={ROOT}
        view={{ ...gView({ delegations: [] }), artifacts: [aPlanRow()] }}
        runView={runViewOf({ isAgents: false })}
        stop={null}
        onDeleted={() => undefined}
      />,
    );
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Open plan' }));
    expect(openDrawer).toHaveBeenLastCalledWith(
      expect.objectContaining({ kind: 'artifact-document' }),
    );
  });
});
