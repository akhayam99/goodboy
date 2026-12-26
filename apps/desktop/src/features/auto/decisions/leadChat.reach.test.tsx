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
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
import { LeadChatUnderTest } from '../testing/LeadChatUnderTest';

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
  return render(<LeadChatUnderTest view={view} rootAgent={ROOT} onOpenArtifact={vi.fn()} />);
};

const RUNNING = [aDelegation({ key: 'impl', role: 'implementer', state: 'running' })];

describe('the Auto dock Stop outside working', () => {
  it('keeps Stop on the chat when Auto is paused at the limit', async () => {
    const stop = vi.fn(async () => 'stopped' as const);
    registerTreeStopPort({ port: stop });
    const view = aView({ phase: 'waiting', delegations: RUNNING, spentUsd: 10, capUsd: 10 });
    renderDock({ view });

    const card = screen.getByRole('group', {
      name: 'The run reached its limit of $10.00. Raise it?',
    });
    expect(card.textContent).toContain(
      'No new agent starts. The agent still running finishes its work',
    );
    fireEvent.click(within(card).getByRole('button', { name: 'Stop run' }));

    await waitFor(() => expect(stop).toHaveBeenCalledWith({ treeId: view.tree.id }));
  });

  it('keeps Stop when the budget blocked Auto', () => {
    const base = aView({ phase: 'blocked', delegations: RUNNING, spentUsd: 10, capUsd: 10 });
    renderDock({
      view: { ...base, tree: { ...base.tree, blockedReason: AUTO_BLOCK_TEXT.budget } },
    });

    expect(screen.getAllByRole('button', { name: 'Stop run' }).length).toBeGreaterThan(0);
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

    expect(document.querySelector('[data-stop-sentence]')?.textContent).toBe('');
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

    fireEvent.click(screen.getByRole('button', { name: 'Approve and build' }));
    const tell = await screen.findByRole('button', { name: 'Resend approval' });
    screen.getByText('You approved the plan, and the message to the Lead failed.');
    expect(screen.queryByRole('button', { name: 'Approve and build' })).toBeNull();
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

    fireEvent.click(screen.getByRole('button', { name: 'Approve and build' }));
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
    fireEvent.click(screen.getByRole('button', { name: 'Approve and build' }));
    await screen.findByRole('button', { name: 'Resend approval' });

    const next = aView({ phase: 'waiting', artifacts: [aPlanRow({ revision: 2 })] });
    useAppStore.setState({ autoTreeViews: { [FIXTURE_SESSION]: [next] } });
    dock.rerender(<LeadChatUnderTest view={next} rootAgent={ROOT} onOpenArtifact={vi.fn()} />);

    screen.getByRole('group', { name: 'Approve plan 2?' });
    screen.getByRole('button', { name: 'Approve and build' });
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
    fireEvent.click(screen.getByRole('radio', { name: /Start with a review/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Add a hint' }));
    fireEvent.change(screen.getByRole('textbox', { name: 'Add a hint' }), {
      target: { value: 'only for ledger-core' },
    });

    const second = aView({ phase: 'waiting', delegations: [asked({ key: 'two' })] });
    useAppStore.setState({ autoTreeViews: { [FIXTURE_SESSION]: [second] } });
    dock.rerender(<LeadChatUnderTest view={second} rootAgent={ROOT} onOpenArtifact={vi.fn()} />);

    expect(screen.queryByRole('textbox', { name: 'Add a hint' })).toBeNull();
    expect(
      screen.getByRole('radio', { name: /Start with a review/ }).getAttribute('aria-checked'),
    ).toBe('false');
  });
});
