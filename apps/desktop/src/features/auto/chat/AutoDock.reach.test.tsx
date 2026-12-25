// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);

const { approveAutoPlan } = vi.hoisted(() => ({ approveAutoPlan: vi.fn() }));

vi.mock('../plan/approveAutoPlan', () => ({ approveAutoPlan }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AUTO_BLOCK_TEXT } from '@goodboy/core/auto';
import { brandId, type AgentId } from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { registerTreeStopPort } from '../treeStopPort';
import { aDelegation, aPlanRow, aView, FIXTURE_SESSION } from '../testing/autoViewFixtures';
import { AutoDockUnderTest } from '../testing/AutoDockUnderTest';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  approveAutoPlan.mockReset();
});

afterEach(() => {
  cleanup();
  registerTreeStopPort({ port: null });
});

const ROOT = anAgent({ id: brandId<AgentId>({ value: 'agent-auto' }) });

const renderDock = ({ view }: { readonly view: AutoTreeView }) => {
  useAppStore.setState({ autoTreeViews: { [FIXTURE_SESSION]: [view] } });
  return render(<AutoDockUnderTest view={view} rootAgent={ROOT} onOpenArtifact={vi.fn()} />);
};

const RUNNING = [aDelegation({ key: 'impl', role: 'implementer', state: 'running' })];

describe('the Auto dock Stop outside working', () => {
  it('keeps Stop on the chat when Auto is paused at the limit', async () => {
    const stop = vi.fn(async () => 'stopped' as const);
    registerTreeStopPort({ port: stop });
    const view = aView({ phase: 'waiting', delegations: RUNNING, spentUsd: 10, capUsd: 10 });
    renderDock({ view });

    expect(document.querySelector('[data-lead-budget="limit"]')?.textContent).toMatch(
      /^Paused at the \$10\.00 limit\. No new agent starts\. The agent still running finishes its work/,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Stop run' }));

    await waitFor(() => expect(stop).toHaveBeenCalledWith({ treeId: view.tree.id }));
  });

  it('keeps Stop when the budget blocked Auto', () => {
    const base = aView({ phase: 'blocked', delegations: RUNNING, spentUsd: 10, capUsd: 10 });
    renderDock({
      view: { ...base, tree: { ...base.tree, blockedReason: AUTO_BLOCK_TEXT.budget } },
    });

    screen.getByRole('button', { name: 'Stop run' });
    expect(screen.queryByRole('button', { name: 'Change approach' })).toBeNull();
  });

  it('keeps Stop while The Lead asks which project to use', () => {
    renderDock({
      view: aView({
        phase: 'waiting',
        pendingRefusal: { action: 'delegate', code: 'mount_missing', roles: ['implementer'] },
      }),
    });

    screen.getByRole('button', { name: 'Stop run' });
    screen.getByText('Where should the Implementer work?');
    expect(screen.queryByRole('button', { name: 'Change approach' })).toBeNull();
  });

  it('draws no Stop once Auto is stopped or finished', () => {
    renderDock({ view: aView({ phase: 'stopped' }) });

    expect(screen.queryByRole('button', { name: /^Stop/ })).toBeNull();
  });
});

describe('the Auto dock live region', () => {
  it('leaves the working sentence to the live row in the chat', () => {
    renderDock({ view: aView({ phase: 'waiting', delegations: RUNNING }) });

    expect(screen.getByRole('status').textContent).toBe('');
  });
});

describe('the Auto dock when Auto was not told', () => {
  it('offers Tell Auto in the dock and sends the approval again', async () => {
    const sendTurn = vi.fn(async () => ({ blockedOverBudget: false }));
    useAppStore.setState({
      sendTurn,
      reportError: vi.fn(async () => undefined),
      loadAutoTrees: async () => undefined,
    });
    approveAutoPlan.mockResolvedValue({
      kind: 'told_failed',
      revision: 1,
      error: new Error('offline'),
    });
    renderDock({ view: aView({ phase: 'waiting', artifacts: [aPlanRow()] }) });

    fireEvent.click(screen.getByRole('button', { name: 'Approve and start Build' }));
    const tell = await screen.findByRole('button', { name: 'Resend approval' });
    screen.getByText("Plan v1 approved. Couldn't send it to Lead.");
    expect(screen.queryByRole('button', { name: 'Approve and start Build' })).toBeNull();
    fireEvent.click(tell);

    await waitFor(() =>
      expect(sendTurn).toHaveBeenCalledWith({
        sessionId: FIXTURE_SESSION,
        agentId: ROOT.id,
        content: 'Approved plan v1.',
      }),
    );
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Resend approval' })).toBeNull(),
    );
  });

  it('keeps Tell Auto when telling fails again', async () => {
    const sendTurn = vi.fn(async () => {
      throw new Error('still offline');
    });
    const reportError = vi.fn(async () => undefined);
    useAppStore.setState({ sendTurn, reportError, loadAutoTrees: async () => undefined });
    approveAutoPlan.mockResolvedValue({
      kind: 'told_failed',
      revision: 1,
      error: new Error('offline'),
    });
    renderDock({ view: aView({ phase: 'waiting', artifacts: [aPlanRow()] }) });

    fireEvent.click(screen.getByRole('button', { name: 'Approve and start Build' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Resend approval' }));

    await waitFor(() =>
      expect(reportError).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Couldn't send the approval to the Lead" }),
      ),
    );
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Resend approval' })).toHaveProperty(
        'disabled',
        false,
      ),
    );
  });

  it('asks for the next version of a plan whose approval was never told', async () => {
    useAppStore.setState({
      sendTurn: vi.fn(async () => ({ blockedOverBudget: false })),
      reportError: vi.fn(async () => undefined),
      loadAutoTrees: async () => undefined,
    });
    approveAutoPlan.mockResolvedValue({
      kind: 'told_failed',
      revision: 1,
      error: new Error('offline'),
    });
    const dock = renderDock({ view: aView({ phase: 'waiting', artifacts: [aPlanRow()] }) });
    fireEvent.click(screen.getByRole('button', { name: 'Approve and start Build' }));
    await screen.findByRole('button', { name: 'Resend approval' });

    const next = aView({ phase: 'waiting', artifacts: [aPlanRow({ revision: 2 })] });
    useAppStore.setState({ autoTreeViews: { [FIXTURE_SESSION]: [next] } });
    dock.rerender(<AutoDockUnderTest view={next} rootAgent={ROOT} onOpenArtifact={vi.fn()} />);

    screen.getByText('Plan v2 needs approval');
    screen.getByRole('button', { name: 'Approve and start Build' });
    expect(screen.queryByRole('button', { name: 'Resend approval' })).toBeNull();
  });
});

describe('the Auto dock next step', () => {
  it('starts clean when another next step takes the place of the one before', () => {
    const asked = ({ key }: { readonly key: string }) =>
      aDelegation({
        key,
        role: 'scout',
        state: 'awaiting_confirm',
        alternatives: [{ label: 'Start with a review', role: 'reviewer' }],
      });
    const first = aView({ phase: 'waiting', delegations: [asked({ key: 'one' })] });
    const dock = renderDock({ view: first });
    fireEvent.click(screen.getByRole('option', { name: /Start with a review/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Add a hint' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Add a hint' }), {
      target: { value: 'only for ledger-core' },
    });

    const second = aView({ phase: 'waiting', delegations: [asked({ key: 'two' })] });
    useAppStore.setState({ autoTreeViews: { [FIXTURE_SESSION]: [second] } });
    dock.rerender(<AutoDockUnderTest view={second} rootAgent={ROOT} onOpenArtifact={vi.fn()} />);

    expect(screen.queryByRole('textbox', { name: 'Add a hint' })).toBeNull();
    expect(
      screen.getByRole('option', { name: /Start with a review/ }).getAttribute('aria-selected'),
    ).toBe('false');
  });
});
