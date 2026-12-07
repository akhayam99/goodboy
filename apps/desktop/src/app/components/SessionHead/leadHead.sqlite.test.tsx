// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { seedAutoSession, seedAutoTree } from '@goodboy/db/test-helpers/auto-seeds';
import {
  brandId,
  type AgentId,
  type IsoDateTime,
  type ProviderRunId,
  type TelemetryRecord,
  type TelemetryRecordId,
  type WorkspaceId,
} from '@goodboy/types';
import { aSession, anAgent } from '@goodboy/types/testing';
import { ToastProvider } from '../../../shared/components/Toast';
import { ObjectMenuProvider } from '../../../features/actions/components/ObjectMenuProvider';
import { LeadPage } from '../../../features/session/components/LeadPage';
import { SessionHeadFrame } from '../../../features/session/components/SessionHeadFrame';
import { captureLocation } from '../../../store/slices/navigation/captureLocation';
import { sessionPlace } from '../../../store/slices/navigation/place';
import { installFakeResizeObserver } from '../../../test/fakeResizeObserver';
import {
  FIXTURE_ROOT,
  FIXTURE_SESSION,
  aView,
} from '../../../features/auto/testing/autoViewFixtures';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { SessionHead } from '.';

const SCOUT = brandId<AgentId>({ value: 'agent-scout-ledger-core' });
const SECOND_ROOT = brandId<AgentId>({ value: 'agent-auto-second' });
const LEAD_RUN = brandId<ProviderRunId>({ value: 'run-lead' });
const SCOUT_RUN = brandId<ProviderRunId>({ value: 'run-scout' });

const SESSION = aSession({
  id: FIXTURE_SESSION,
  goal: 'Fix the Northwind drawer links',
  workspaceId: brandId<WorkspaceId>({ value: 'workspace-harborline' }),
});

const LEAD = anAgent({
  id: FIXTURE_ROOT,
  sessionId: FIXTURE_SESSION,
  kind: 'auto',
  name: 'Release checks for payments-api',
  runId: LEAD_RUN,
});
const SCOUT_AGENT = anAgent({
  id: SCOUT,
  sessionId: FIXTURE_SESSION,
  name: 'Scout',
  runId: SCOUT_RUN,
  parentAgentId: FIXTURE_ROOT,
});
const OTHER_LEAD = anAgent({
  id: SECOND_ROOT,
  sessionId: FIXTURE_SESSION,
  kind: 'auto',
  name: 'Triage notify-relay alerts',
});

type RecordParams = {
  readonly runId: ProviderRunId;
  readonly costUsd: number;
};

const recordOf = ({ runId, costUsd }: RecordParams): TelemetryRecord => ({
  id: brandId<TelemetryRecordId>({ value: `telemetry-${runId}` }),
  runId,
  sessionId: FIXTURE_SESSION,
  kind: 'turn',
  provider: 'anthropic',
  model: 'claude-sonnet-5-5',
  inputTokens: 12_000,
  outputTokens: 900,
  estimatedCostUsd: costUsd,
  recordedAt: brandId<IsoDateTime>({ value: '2026-11-27T09:00:00.000Z' }),
});

let useAppStore: StoryStore;

type SeedParams = {
  readonly hasSecondRun?: boolean;
};

const mountLead = async ({ hasSecondRun = false }: SeedParams = {}) => {
  const second = {
    ...aView({ phase: 'done' }),
    tree: { ...aView().tree, rootAgentId: SECOND_ROOT },
  };
  act(() => {
    useAppStore.getState().navigate({
      to: { at: 'agent', sessionId: FIXTURE_SESSION, agentId: FIXTURE_ROOT },
    });
  });
  const view = render(
    <ToastProvider>
      <ObjectMenuProvider>
        <SessionHeadFrame head={<SessionHead session={SESSION} />}>
          <LeadPage session={SESSION} agent={LEAD} isChatActive onBack={() => undefined} />
        </SessionHeadFrame>
      </ObjectMenuProvider>
    </ToastProvider>,
  );
  await waitFor(() =>
    expect(useAppStore.getState().sessionTelemetry[FIXTURE_SESSION]).toBeDefined(),
  );
  act(() => {
    useAppStore.setState({
      currentWorkspaceId: SESSION.workspaceId,
      sessions: [SESSION],
      sessionPhaseRuns: {
        [FIXTURE_SESSION]: hasSecondRun ? [LEAD, SCOUT_AGENT, OTHER_LEAD] : [LEAD, SCOUT_AGENT],
      },
      autoTreeViews: {
        [FIXTURE_SESSION]: hasSecondRun
          ? [aView({ phase: 'done' }), second]
          : [aView({ phase: 'done' })],
      },
      sessionTelemetry: {
        [FIXTURE_SESSION]: [
          recordOf({ runId: LEAD_RUN, costUsd: 0.82 }),
          recordOf({ runId: SCOUT_RUN, costUsd: 1.18 }),
        ],
      },
    });
  });
  return view;
};

const headOf = (): HTMLElement => {
  const head = document.querySelector<HTMLElement>('[data-session-head]');
  if (head === null) {
    throw new Error('no session head');
  }
  return head;
};

const verbosityOfLead = async () =>
  (
    await storySqlite().select<{ verbosity: string | null }>(
      'SELECT verbosity FROM agents WHERE id = ?',
      [FIXTURE_ROOT],
    )
  )[0]?.verbosity;

beforeAll(async () => {
  installFakeResizeObserver();
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  await seedAutoSession({ db: storySqlite(), agentIds: [FIXTURE_ROOT, SCOUT] });
  await storySqlite().execute('UPDATE agents SET name = ? WHERE id = ?', [LEAD.name, FIXTURE_ROOT]);
  await seedAutoTree({ db: storySqlite() });
  stubStoryInvoke({
    check_provider_budget: () => new Promise<never>(() => undefined),
    workflow_list: [],
  });
});

afterEach(cleanup);

describe('the Lead page head', () => {
  it('is one page head: session name, crumbs, the Lead title with its state and a menu', async () => {
    const { container } = await mountLead();

    const head = await waitFor(headOf);
    within(head).getByRole('button', { name: 'Fix the Northwind drawer links' });
    const page = head.querySelector<HTMLElement>('[data-session-head-page]');
    if (page === null) {
      throw new Error('no page slot');
    }
    within(page).getByRole('heading', { name: 'Release checks for payments-api' });
    within(page).getByRole('img', { name: 'Lead' });
    within(page).getByRole('img', { name: 'Idle' });
    within(head).getByRole('button', { name: /^Spend \$2\.00\. Limit: / });
    within(page).getByRole('button', { name: 'More agent actions' });
    const crumbs = [...container.querySelectorAll<HTMLElement>('[data-session-crumbs]')];
    expect(crumbs.map((nav) => nav.closest('[data-session-head]') !== null)).toEqual([true]);
    const trail = crumbs[0];
    if (trail === undefined) {
      throw new Error('no trail');
    }
    within(trail).getByRole('button', { name: 'Fix the Northwind drawer links' });
    expect(within(trail).queryByText('Release checks for payments-api')).toBeNull();
    expect(container.querySelectorAll('[data-session-head]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-head-nav]')).toHaveLength(1);
    expect(container.querySelectorAll('[data-slot="pane-title-row"]')).toHaveLength(1);
    expect(container.querySelector('[data-agent-settings]')).toBeNull();
    expect(container.querySelector('[data-glance]')).toBeNull();
  });

  it('opens the Overview in one click on the session title, with no menu', async () => {
    await mountLead();

    const title = await screen.findByRole('button', { name: 'Fix the Northwind drawer links' });
    expect(title.getAttribute('aria-haspopup')).toBeNull();
    fireEvent.click(title);

    expect(captureLocation({ state: useAppStore.getState() }).place).toEqual(
      sessionPlace({ sessionId: FIXTURE_SESSION }),
    );
  });

  it('holds the limit once, in the composer after the level, with its form in the popover', async () => {
    await mountLead();

    const chip = await screen.findByRole('button', { name: /^Limit: / });
    const level = await screen.findByRole('button', { name: /^Initiative level \d/ });
    expect(chip.closest('[data-composer-toolbar]')).not.toBeNull();
    expect(screen.getAllByRole('button', { name: /^Limit: / })).toHaveLength(1);
    expect(level.compareDocumentPosition(chip) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(chip);

    const popover = await screen.findByRole('dialog', { name: 'Spend and limit' });
    within(popover).getByRole('form', { name: 'Limit for this Lead' });
  });

  it('switches runs from the run title and only when there are two', async () => {
    const single = await mountLead();
    await screen.findByRole('heading', { name: 'Release checks for payments-api' });
    expect(screen.queryByRole('button', { name: 'Switch run' })).toBeNull();
    single.unmount();

    await mountLead({ hasSecondRun: true });
    fireEvent.click(await screen.findByRole('button', { name: 'Switch run' }));
    const menu = await screen.findByRole('group', { name: 'Runs' });
    expect(within(menu).getAllByRole('button')).toHaveLength(2);
    expect(within(menu).getAllByRole('img')).toHaveLength(2);
    fireEvent.click(within(menu).getByRole('button', { name: /Triage notify-relay alerts/ }));

    expect(captureLocation({ state: useAppStore.getState() }).place).toMatchObject({
      at: 'session',
      view: { agentId: SECOND_ROOT },
    });
  });

  it('holds the reply length first in the menu and saves it for this Lead only', async () => {
    await mountLead();

    fireEvent.click(await screen.findByRole('button', { name: 'More agent actions' }));
    const lead = document.querySelector<HTMLElement>('[data-menu-lead]');
    if (lead === null) {
      throw new Error('no menu lead');
    }
    fireEvent.click(within(lead).getByRole('tab', { name: 'Long' }));

    await waitFor(async () => expect(await verbosityOfLead()).toBe('verbose'));
    expect(
      await storySqlite().select('SELECT id FROM agents WHERE verbosity IS NOT NULL'),
    ).toHaveLength(1);
  });

  it('keeps the old reply length and says why when the write fails, then saves on the next pick', async () => {
    await mountLead();
    fireEvent.click(await screen.findByRole('button', { name: 'More agent actions' }));
    const lead = document.querySelector<HTMLElement>('[data-menu-lead]');
    if (lead === null) {
      throw new Error('no menu lead');
    }
    await storySqlite().execute('ALTER TABLE agents RENAME TO agents_away');
    fireEvent.click(within(lead).getByRole('tab', { name: 'Long' }));

    const alert = await within(lead).findByRole('alert');
    expect(alert.textContent).toContain("Couldn't change it.");
    expect(within(lead).getByRole('tab', { name: 'Normal' }).getAttribute('aria-selected')).toBe(
      'true',
    );

    await storySqlite().execute('ALTER TABLE agents_away RENAME TO agents');
    fireEvent.click(within(lead).getByRole('tab', { name: 'Short' }));

    await waitFor(async () => expect(await verbosityOfLead()).toBe('brief'));
    expect(within(lead).queryByRole('alert')).toBeNull();
  });

  it('keeps the level chip in the composer, off the head', async () => {
    const { container } = await mountLead();

    const chip = await screen.findByRole('button', { name: /^Initiative level \d/ });
    expect(chip.closest('[data-composer-toolbar]')).not.toBeNull();
    expect(container.querySelector('[data-session-head]')?.contains(chip)).toBe(false);
  });
});
