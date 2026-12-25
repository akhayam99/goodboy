// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  brandId,
  type AgentId,
  type ArtifactId,
  type IsoDateTime,
  type ProviderRunId,
} from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import {
  aDelegation,
  anArtifactRow,
  aPlanRow,
  aView,
  FIXTURE_SESSION,
} from '../testing/autoViewFixtures';
import { aPlanDraft } from '../../../test/planDrawerFixtures';
import { aPlan } from '../../../test/planFixtures';
import { LeadChatUnderTest } from '../testing/LeadChatUnderTest';
import { registerTreeRetryPort } from '../treeRetryPort';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

const ROOT = anAgent({ id: brandId<AgentId>({ value: 'agent-auto' }) });

type RenderParams = {
  readonly view: AutoTreeView;
  readonly onOpenArtifact?: (artifactId: string) => void;
};

const renderDock = ({ view, onOpenArtifact = vi.fn() }: RenderParams) => {
  useAppStore.setState({ autoTreeViews: { [FIXTURE_SESSION]: [view] } });
  return render(<LeadChatUnderTest view={view} rootAgent={ROOT} onOpenArtifact={onOpenArtifact} />);
};

const lineOf = () =>
  document.querySelector('[data-decision-line]')?.querySelector('.line-clamp-2')?.textContent;

describe('the decisions of the Lead in the chat', () => {
  it('asks for the plan with one primary, the approve label, and Read the plan, and no button for a change', () => {
    const onOpenArtifact = vi.fn();
    renderDock({
      view: aView({ phase: 'waiting', artifacts: [aPlanRow()] }),
      onOpenArtifact,
    });

    const card = screen.getByRole('group', { name: 'Approve the plan?' });
    screen.getByText('Retry-safe credit retries');
    screen.getByRole('button', { name: 'Approve and build' });
    expect(screen.queryByRole('button', { name: 'Ask for changes' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Read the plan' }));
    expect(onOpenArtifact).toHaveBeenCalledWith('artifact-plan');
    expect(card.querySelectorAll('button')).toHaveLength(2);
  });

  it('asks for the plan that waits when an older plan was used', () => {
    const waiting = anArtifactRow({
      id: 'artifact-plan-2',
      kind: 'plan',
      title: 'Second',
      revision: 2,
    });
    const used = {
      ...anArtifactRow({ id: 'artifact-plan-1', kind: 'plan', title: 'First' }),
      status: 'consumed',
    } as const;
    renderDock({ view: aView({ phase: 'waiting', artifacts: [waiting, used] }) });

    screen.getByRole('group', { name: 'Approve plan 2?' });
    screen.getByRole('button', { name: 'Approve and build' });
  });

  it('says plan v1 is updating to v2 while the plan is revised, with no Approve for the old plan', () => {
    renderDock({
      view: aView({
        phase: 'waiting',
        artifacts: [aPlanRow({ approvalState: 'revising', openRevise: 'delegation-revise' })],
      }),
    });

    expect(lineOf()).toBe('Plan 1 is on hold. The Planner works on plan 2');
    expect(screen.queryByRole('button', { name: 'Approve and build' })).toBeNull();
    screen.getByRole('button', { name: 'Read the plan Retry-safe credit retries' });
  });

  it('never says the Planner works on a revise that still waits for your next step', () => {
    renderDock({
      view: aView({
        phase: 'waiting',
        artifacts: [aPlanRow({ approvalState: 'revising', openRevise: 'delegation-revise' })],
        delegations: [
          aDelegation({
            key: 'revise',
            role: 'planner',
            state: 'awaiting_confirm',
            reviseOf: 'artifact-plan',
            baseRevision: 1,
          }),
        ],
      }),
    });

    expect(lineOf()).toBe('Plan 1 is on hold. The next step changes it');
  });

  it('folds an approved plan to one line', () => {
    renderDock({
      view: aView({
        phase: 'waiting',
        artifacts: [aPlanRow({ approvalState: 'approved', approvedRevision: 1 })],
      }),
    });

    expect(lineOf()).toBe('You approved the plan');
    expect(document.querySelector('[data-decision-state="done"]')).not.toBeNull();
    expect(screen.queryByRole('button', { name: 'Approve and build' })).toBeNull();
  });

  it('keeps the line once a writer took the plan', () => {
    renderDock({
      view: aView({
        phase: 'waiting',
        artifacts: [
          {
            ...aPlanRow({ approvalState: 'approved', approvedRevision: 1 }),
            status: 'consumed',
          },
        ],
      }),
    });

    expect(lineOf()).toBe('You approved the plan');
    expect(screen.queryByRole('button', { name: 'Approve and build' })).toBeNull();
  });

  it.each([4, 5] as const)('consumes the plan at level %i: no row, no chip, no pane', (level) => {
    const onOpenArtifact = vi.fn();
    renderDock({
      view: { ...aView({ phase: 'waiting', artifacts: [aPlanRow()] }), level },
      onOpenArtifact,
    });

    expect(document.querySelector('[data-decision-line], [data-decision]')).toBeNull();
    expect(screen.queryByRole('button', { name: /Read the plan/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Approve and build' })).toBeNull();
    expect(onOpenArtifact).not.toHaveBeenCalled();
  });

  it('folds to one Stop with no status text of its own when there is no plan', () => {
    renderDock({
      view: aView({
        phase: 'waiting',
        delegations: [aDelegation({ key: 'impl', role: 'implementer', state: 'running' })],
      }),
    });

    expect(document.querySelector('[data-decision-line], [data-decision]')).toBeNull();
    screen.getByRole('button', { name: 'Stop run' });
  });

  it('shows a failed tree with its reason and a filled Retry', async () => {
    const retry = vi.fn(async () => ({ kind: 'retried' as const }));
    registerTreeRetryPort({ port: retry });
    const base = aView({ phase: 'blocked' });
    const view = { ...base, tree: { ...base.tree, blockedReason: 'The provider did not answer.' } };
    renderDock({ view });

    screen.getByText('The provider did not answer.');
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => expect(retry).toHaveBeenCalledWith({ treeId: view.tree.id }));
    registerTreeRetryPort({ port: null });
  });

  it('offers no way to open the whole Lead history from a blocked tree', () => {
    const base = aView({ phase: 'blocked' });
    const view = { ...base, tree: { ...base.tree, blockedReason: 'The provider did not answer.' } };
    renderDock({ view });

    screen.getByText('The provider did not answer.');
    screen.getByRole('button', { name: 'Retry' });
    expect(screen.queryByRole('button', { name: 'Open transcript' })).toBeNull();
  });

  it('keeps the old state and shows why when the retry is refused', async () => {
    registerTreeRetryPort({
      port: vi.fn(async () => ({ kind: 'refused' as const, message: 'The tree moved on.' })),
    });
    const base = aView({ phase: 'blocked' });
    const view = { ...base, tree: { ...base.tree, blockedReason: 'The provider did not answer.' } };
    renderDock({ view });

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await screen.findByText(/The tree moved on\./);
    screen.getByText('The provider did not answer.');
    registerTreeRetryPort({ port: null });
  });

  it('keeps the plan one click away while a permission is open', () => {
    const run = brandId<ProviderRunId>({ value: 'run-1' });
    const at = brandId<IsoDateTime>({ value: '2026-11-06T10:00:00.000Z' });
    useAppStore.setState({
      agentTurnState: { [ROOT.id]: { kind: 'blocked', runId: run, blockedAt: at } },
      transcripts: {
        [ROOT.id]: [
          {
            kind: 'permission_request',
            runId: run,
            toolUseId: 'tool-1',
            toolName: 'Read',
            input: {},
            at,
          },
        ],
      },
    });

    renderDock({ view: aView({ phase: 'waiting', artifacts: [aPlanRow()] }) });

    screen.getByRole('button', { name: 'Approve and build' });
    screen.getByText('1 of 2');
    fireEvent.click(screen.getByRole('button', { name: /Use Read\? waits after/ }));
    screen.getByRole('group', { name: 'Use Read?' });
    fireEvent.click(screen.getByRole('button', { name: /Approve the plan\? waits after/ }));
    screen.getByRole('button', { name: 'Approve and build' });
  });

  it('fills Send to planner while comments wait, and keeps Approve anyway in the menu', async () => {
    const plan = aPlan({
      id: brandId<ArtifactId>({ value: 'artifact-plan' }),
      sessionId: FIXTURE_SESSION,
    });
    useAppStore.setState({
      sessionPlans: { [FIXTURE_SESSION]: [plan] },
      artifactComments: {
        [FIXTURE_SESSION]: [
          aPlanDraft({ id: 'draft-1', artifactId: plan.id, sessionId: FIXTURE_SESSION }),
          aPlanDraft({ id: 'draft-2', artifactId: plan.id, sessionId: FIXTURE_SESSION }),
        ],
      },
      loadArtifactComments: async () => undefined,
    });

    renderDock({ view: aView({ phase: 'waiting', artifacts: [aPlanRow()] }) });

    screen.getByRole('group', { name: 'Send your 2 comments on the plan?' });
    expect(screen.queryByRole('button', { name: 'Approve and build' })).toBeNull();
    const button = screen.getByRole('button', { name: 'Send to planner' });
    expect(button.getAttribute('data-variant')).toBe('primary');
    fireEvent.click(screen.getByRole('button', { name: 'More plan actions' }));
    await screen.findByRole('menuitem', { name: 'Approve anyway' });
    screen.getByRole('menuitem', { name: 'Discard your comments' });
  });

  it('offers the next step that revises a plan as the one decision, with no Approve', () => {
    renderDock({
      view: aView({
        phase: 'waiting',
        artifacts: [aPlanRow()],
        delegations: [
          {
            ...aDelegation({ key: 'plan', role: 'planner', state: 'awaiting_confirm' }),
            reviseOf: 'artifact-plan',
            baseRevision: 1,
          },
        ],
      }),
    });

    screen.getByRole('group', { name: 'What comes next?' });
    expect(screen.queryByRole('button', { name: 'Approve and build' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Continue' }).getAttribute('data-variant')).toBe(
      'primary',
    );
  });

  it('says Stopped by you when the tree was stopped while the root agent was idle', () => {
    renderDock({ view: aView({ phase: 'stopped' }) });

    screen.getByText('Stopped by you. What they wrote is kept.');
    expect(document.querySelector('[data-dock-line="stopped"]')).not.toBeNull();
  });

  it('leaves the stopped sentence to the agent notice once the root agent is stopped', () => {
    const stoppedRoot = anAgent({ id: ROOT.id, status: 'stopped' });
    const view = aView({ phase: 'stopped' });
    useAppStore.setState({ autoTreeViews: { [FIXTURE_SESSION]: [view] } });
    render(<LeadChatUnderTest view={view} rootAgent={stoppedRoot} onOpenArtifact={vi.fn()} />);

    expect(document.querySelector('[data-dock-line="stopped"]')).toBeNull();
  });

  it('keeps Stop for a plan that waits while a sibling agent runs', () => {
    renderDock({
      view: aView({
        phase: 'waiting',
        artifacts: [aPlanRow()],
        delegations: [aDelegation({ key: 'impl', role: 'implementer', state: 'running' })],
      }),
    });

    screen.getByRole('button', { name: 'Stop run' });
  });

  it('asks before it discards the comments, then removes each one', async () => {
    const plan = aPlan({
      id: brandId<ArtifactId>({ value: 'artifact-plan' }),
      sessionId: FIXTURE_SESSION,
    });
    const remove = vi.fn(async () => true);
    useAppStore.setState({
      sessionPlans: { [FIXTURE_SESSION]: [plan] },
      artifactComments: {
        [FIXTURE_SESSION]: [
          aPlanDraft({ id: 'draft-1', artifactId: plan.id, sessionId: FIXTURE_SESSION }),
          aPlanDraft({ id: 'draft-2', artifactId: plan.id, sessionId: FIXTURE_SESSION }),
        ],
      },
      loadArtifactComments: async () => undefined,
      removeArtifactComment: remove,
    });
    renderDock({ view: aView({ phase: 'waiting', artifacts: [aPlanRow()] }) });

    fireEvent.click(screen.getByRole('button', { name: 'More plan actions' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Discard your comments' }));
    expect(remove).not.toHaveBeenCalled();
    screen.getByText('Discard 2 comments?');
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }));

    await waitFor(() => expect(remove).toHaveBeenCalledTimes(2));
    expect(remove).toHaveBeenCalledWith({ sessionId: FIXTURE_SESSION, commentId: 'draft-1' });
  });

  it('reports a comment that could not be discarded', async () => {
    const plan = aPlan({
      id: brandId<ArtifactId>({ value: 'artifact-plan' }),
      sessionId: FIXTURE_SESSION,
    });
    const reportError = vi.fn(async () => undefined);
    useAppStore.setState({
      sessionPlans: { [FIXTURE_SESSION]: [plan] },
      artifactComments: {
        [FIXTURE_SESSION]: [
          aPlanDraft({ id: 'draft-1', artifactId: plan.id, sessionId: FIXTURE_SESSION }),
          aPlanDraft({ id: 'draft-2', artifactId: plan.id, sessionId: FIXTURE_SESSION }),
        ],
      },
      loadArtifactComments: async () => undefined,
      removeArtifactComment: vi.fn(async () => {
        throw new Error('database is locked');
      }),
      reportError,
    });
    renderDock({ view: aView({ phase: 'waiting', artifacts: [aPlanRow()] }) });

    fireEvent.click(screen.getByRole('button', { name: 'More plan actions' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Discard your comments' }));
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }));

    await waitFor(() =>
      expect(reportError).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Couldn't discard the comments",
          sessionId: FIXTURE_SESSION,
        }),
      ),
    );
  });

  it('draws nothing when no plan exists and nothing runs', () => {
    renderDock({ view: aView({ phase: 'done' }) });

    expect(document.querySelector('[data-lead-chat]')?.textContent).toBe('');
  });
});
