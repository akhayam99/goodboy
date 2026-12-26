// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { brandId, type AgentId, type ProjectId } from '@goodboy/types';
import { anAgent } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { branchTabPlaceOf } from '../../branch/branchTabPlaceOf';
import { aMountView } from '../../session/testing/aMountView';
import { aProjectMountOf } from '../../session/testing/aProjectMountOf';
import { LeadChatUnderTest } from '../testing/LeadChatUnderTest';
import { FIXTURE_SESSION } from '../testing/autoViewFixtures';
import { workLeadMergeView } from '../testing/workLeadMergeView';
import { workLeadDependencyView } from '../testing/workLeadDependencyView';
import { workLeadPushView } from '../testing/workLeadPushView';
import { CONFIRM_REFUSED_REASON } from '../CONFIRM_REFUSED_REASON';
import { registerAskAnswerPort, type AskAnswerPort } from '../askAnswerPort';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
  registerAskAnswerPort({ port: null });
});

const ROOT = anAgent({ id: brandId<AgentId>({ value: 'agent-auto' }) });

type RenderParams = {
  readonly view: AutoTreeView;
  readonly port: AskAnswerPort;
};

const allowReady = (): Promise<HTMLElement> =>
  waitFor(() => {
    const allow = screen.getByRole('button', { name: 'Allow nock@14.0.1' });
    expect(allow.hasAttribute('disabled')).toBe(false);
    return allow;
  });

const renderDock = ({ view, port }: RenderParams) => {
  registerAskAnswerPort({ port });
  useAppStore.setState({
    autoTreeViews: { [FIXTURE_SESSION]: [view] },
    loadAutoTrees: async () => undefined,
  });
  return render(<LeadChatUnderTest view={view} rootAgent={ROOT} onOpenArtifact={vi.fn()} />);
};

describe('the asks of the Lead in the chat', () => {
  it('draws a dependency ask with one primary and one quiet answer', () => {
    renderDock({
      view: workLeadDependencyView(),
      port: vi.fn<AskAnswerPort>(async () => 'allowed'),
    });

    screen.getByRole('group', { name: 'Install this dependency?' });
    screen.getByText('The Tester asks');
    screen.getByRole('button', { name: 'Allow nock@14.0.1' });
    screen.getByRole('button', { name: 'Do it without' });
    expect(document.querySelectorAll('[data-decision] button')).toHaveLength(2);
  });

  it('draws the asked package with the one block that shows what will run', () => {
    renderDock({
      view: workLeadDependencyView(),
      port: vi.fn<AskAnswerPort>(async () => 'allowed'),
    });
    expect(screen.getByRole('group', { name: 'What will run' }).textContent).toContain(
      'nock@14.0.1',
    );
  });

  it('holds a long subject back until Show all, and keeps the other answer', async () => {
    const view = workLeadDependencyView();
    const subject = Array.from({ length: 13 }, (_, index) => `package-${index}@1.0.0`).join('\n');
    const port = vi.fn<AskAnswerPort>(async () => 'allowed');
    renderDock({
      view: { ...view, grantAsks: (view.grantAsks ?? []).map((ask) => ({ ...ask, subject })) },
      port,
    });
    expect(screen.queryByRole('button', { name: /^Allow/ })).toBeNull();
    screen.getByRole('button', { name: 'Do it without' });
    fireEvent.click(screen.getByRole('button', { name: 'Show all 13 lines' }));
    const allow = screen.getByRole('button', { name: /^Allow/ });
    await waitFor(() => expect(allow.hasAttribute('disabled')).toBe(false));
    fireEvent.click(allow);
    await waitFor(() => expect(port).toHaveBeenCalledTimes(1));
  });

  it('leaves the push to its row in the chat and draws only the pull request ask', () => {
    renderDock({ view: workLeadPushView(), port: vi.fn<AskAnswerPort>(async () => 'allowed') });

    expect(screen.queryByRole('button', { name: 'Push' })).toBeNull();
    expect(screen.queryByRole('button', { name: "Don't push" })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Open the pull request\? waits after/ }));
    screen.getByRole('button', { name: 'Open the pull request' });
  });

  it('opens the changes of the branch the pull request is for, and answers nothing', () => {
    const port = vi.fn<AskAnswerPort>(async () => 'allowed');
    const navigate = vi.fn<ReturnType<StoryStore['getState']>['navigate']>();
    renderDock({ view: workLeadPushView(), port });
    const view = aMountView({
      key: 'ledger-core',
      sessionId: FIXTURE_SESSION,
      projectId: brandId<ProjectId>({ value: 'project-ledger-core' }),
      projectName: 'ledger-core',
      branch: 'hl/ledger-csv',
    });
    useAppStore.setState({
      navigate,
      sessionProjectMounts: {
        [FIXTURE_SESSION]: [aProjectMountOf({ view })],
      },
    });
    fireEvent.click(screen.getByRole('button', { name: /Open the pull request\? waits after/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Read the changes' }));

    expect(navigate).toHaveBeenCalledWith({
      to: branchTabPlaceOf({ sessionId: FIXTURE_SESSION, mountId: view.id, tab: 'files' }),
    });
    expect(port).not.toHaveBeenCalled();
  });

  it('asks whether the pull request merges, with a yes and a no', async () => {
    const port = vi.fn<AskAnswerPort>(async () => 'declined');
    renderDock({ view: workLeadMergeView(), port });

    screen.getByRole('group', { name: 'Your goal asks to merge #57 when its checks pass' });
    screen.getByText('Only commit abc1234. GitHub merges it once reviews and checks pass.');
    screen.getByRole('button', { name: 'Yes, merge #57' });
    fireEvent.click(screen.getByRole('button', { name: "No, don't merge" }));

    await waitFor(() =>
      expect(port).toHaveBeenCalledWith({
        askId: 'merge:delegation-scribe:abc1234def5678',
        answer: 'decline',
      }),
    );
  });

  it('answers by ask id once and drops a second answer to the same ask', async () => {
    const port = vi.fn<AskAnswerPort>(async () => 'allowed');
    renderDock({ view: workLeadDependencyView(), port });

    const allow = await allowReady();
    fireEvent.click(allow);
    fireEvent.click(allow);
    await waitFor(() => expect(port).toHaveBeenCalledTimes(1));
    expect(port).toHaveBeenCalledWith({
      askId: 'grant:grant-dependency-attempt-tester',
      answer: 'allow',
    });
  });

  it('keeps the ask and shows the reason when the answer is refused', async () => {
    renderDock({
      view: workLeadDependencyView(),
      port: vi.fn<AskAnswerPort>(async () => 'refused'),
    });

    fireEvent.click(screen.getByRole('button', { name: 'Do it without' }));

    await screen.findByText(CONFIRM_REFUSED_REASON);
    screen.getByRole('button', { name: 'Allow nock@14.0.1' });
  });

  it('keeps the ask and shows the error when the answer fails', async () => {
    renderDock({
      view: workLeadDependencyView(),
      port: vi.fn<AskAnswerPort>(async () => {
        throw new Error('The database is locked.');
      }),
    });

    fireEvent.click(await allowReady());

    await screen.findByText('The database is locked.');
  });

  it('clears when the same ask is answered from the board row', () => {
    const view = workLeadDependencyView();
    const { rerender } = renderDock({ view, port: vi.fn<AskAnswerPort>(async () => 'allowed') });
    screen.getByRole('group', { name: 'Install this dependency?' });

    rerender(
      <LeadChatUnderTest
        view={{ ...view, grantAsks: [] }}
        rootAgent={ROOT}
        onOpenArtifact={vi.fn()}
      />,
    );

    expect(screen.queryByRole('group')).toBeNull();
  });
});
