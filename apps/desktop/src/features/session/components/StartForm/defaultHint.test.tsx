// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { StartGuidanceChip } from './StartGuidanceChip';

const HARBORLINE = aWorkspace({ name: 'Harborline' });

let useAppStore: StoryStore;
const patchWorkspaceOverrides = vi.fn(async (): Promise<void> => undefined);
const onPick = vi.fn();

const makeDefault = () => screen.getByRole('button', { name: 'Make this the default' });

const passSeconds = (seconds: number): Promise<void> =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(seconds * 1_000);
  });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  patchWorkspaceOverrides.mockClear();
  onPick.mockClear();
  useAppStore.setState({
    workspaces: [HARBORLINE],
    patchWorkspaceOverrides,
    loadWorkspaceProfile: async () => undefined,
  });
  render(
    <StartGuidanceChip
      workspaceId={HARBORLINE.id}
      value="Keep it small."
      workspaceText=""
      workspaceName="Harborline"
      isDisabled={false}
      onPick={onPick}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: /^Hint/ }));
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

describe('making the hint of a session the default', () => {
  it('gives the button back and keeps the hint when the saved settings never open', async () => {
    useAppStore.setState({ loadWorkspaceOverrides: () => new Promise<never>(() => undefined) });

    fireEvent.click(makeDefault());
    await passSeconds(5);

    screen.getByText("Couldn't save the default. Try again.");
    expect(patchWorkspaceOverrides).not.toHaveBeenCalled();
    expect(onPick).not.toHaveBeenCalled();

    useAppStore.setState({ loadWorkspaceOverrides: async () => undefined });
    fireEvent.click(makeDefault());
    await passSeconds(0);

    expect(patchWorkspaceOverrides).toHaveBeenCalledTimes(1);
    expect(onPick).toHaveBeenCalledWith({ next: null });
  });

  it('says so and keeps the hint when the saved settings fail to open', async () => {
    useAppStore.setState({
      loadWorkspaceOverrides: async () => {
        throw new Error('database is locked');
      },
    });

    fireEvent.click(makeDefault());
    await passSeconds(0);

    screen.getByText("Couldn't save the default. Try again.");
    expect(onPick).not.toHaveBeenCalled();
  });
});
