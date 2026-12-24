// @vitest-environment happy-dom

const chunk = vi.hoisted(() => ({ isBroken: false, picks: 0 }));

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../features/workspace/components/StageBoard/WorkspaceBoard', () => ({
  get WorkspaceBoard() {
    chunk.picks += 1;
    if (chunk.isBroken) {
      throw new Error('the board chunk did not load');
    }
    return () => <p>board drawn</p>;
  },
}));

import { Activity } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SKELETON_SHOW_AFTER_MS } from '@goodboy/ui';
import { WORKSPACE_ID } from '../../MockScene/scenes/BoardScene';
import { PanelBoundary } from '../../PanelBoundary';
import { LazyWorkspaceBoard } from '.';

type HostProps = {
  readonly isShown: boolean;
};

const Host = ({ isShown }: HostProps) => (
  <Activity mode={isShown ? 'visible' : 'hidden'}>
    <PanelBoundary leaveLabel="Open home" onLeave={() => undefined}>
      <LazyWorkspaceBoard workspaceId={WORKSPACE_ID} />
    </PanelBoundary>
  </Activity>
);

beforeEach(() => {
  chunk.isBroken = false;
  chunk.picks = 0;
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('LazyWorkspaceBoard', () => {
  it('draws nothing for a quick load and the skeleton only for a slow one', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    render(<Host isShown />);
    expect(screen.queryByRole('status', { name: 'Loading the board' })).toBeNull();

    act(() => {
      vi.advanceTimersByTime(SKELETON_SHOW_AFTER_MS);
    });

    expect(screen.queryByRole('status', { name: 'Loading the board' })).not.toBeNull();
    vi.useRealTimers();
    expect(await screen.findByText('board drawn')).toBeDefined();
  });

  it('loads the board once, however often it is opened', async () => {
    const view = render(<Host isShown />);
    await screen.findByText('board drawn');

    view.rerender(<Host isShown={false} />);
    view.rerender(<Host isShown />);

    expect(screen.queryByText('board drawn')).not.toBeNull();
    expect(chunk.picks).toBe(1);
  });

  it('says that a failed load failed, and Retry loads it again', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    chunk.isBroken = true;
    render(<Host isShown />);
    expect(await screen.findByText("This page couldn't be drawn")).toBeDefined();

    chunk.isBroken = false;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByText('board drawn')).toBeDefined();
  });
});
