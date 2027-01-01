// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () => {
  const { sceneInvoke } = await import('../../../../../test/sceneInvoke');
  return { invoke: vi.fn((command: string, args?: unknown) => sceneInvoke({ command, args })) };
});
vi.mock('@tauri-apps/api/event', () => ({ listen: vi.fn(async () => () => undefined) }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { ToastProvider } from '../../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
} from '../../../../../store/storyHarness';
import { clearSceneInvoke } from '../../../../../test/sceneInvoke';
import { NOGIT_CHANGES_SCENES } from './changesScenes';

beforeAll(async () => {
  await import('../../../../../features/session/components/SessionWorkspace/parts/FilesPane');
});

const SETTLE_MS = 3_000;

type SceneName = keyof typeof NOGIT_CHANGES_SCENES;

type MountParams = Readonly<{ name: SceneName }>;

beforeAll(async () => {
  await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval'] });
});

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  clearSceneInvoke();
});

const settle = async () => {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
  });
};

const mount = async ({ name }: MountParams): Promise<void> => {
  const Scene = NOGIT_CHANGES_SCENES[name];
  render(
    <ToastProvider>
      <Scene />
    </ToastProvider>,
  );
  await settle();
};

describe('the Changes scenes of acme-notes', () => {
  it('lists the three turns with their titles and the history size', async () => {
    await mount({ name: 'u26-nogit-changes-list-light' });

    expect(screen.getByText('Reply 3 · Tighten the intro')).toBeDefined();
    expect(screen.getByText('Reply 1 · Fix typos')).toBeDefined();
    expect(screen.getByRole('button', { name: 'pricing.md, reply 1' }).textContent).toContain(
      'Restored',
    );
    expect(screen.getByText('Saved versions use 18 MB of 1.0 GB')).toBeDefined();
  });

  it('asks in place when launch-memo.md changed after the turn', async () => {
    await mount({ name: 'u26-nogit-changes-conflict-dark' });

    expect(screen.getByText('launch-memo.md changed after this reply.')).toBeDefined();
  });

  it('restores anyway and offers Undo restore, which puts the text back', async () => {
    await mount({ name: 'u26-nogit-changes-restored-light' });

    expect(screen.getByText('Restored launch-memo.md to before reply 3.')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Undo restore' }));
    await settle();
    expect(
      screen.getByRole('button', { name: 'launch-memo.md, reply 3' }).textContent,
    ).not.toContain('Restored');
  });

  it.each(['u26-nogit-changes-partial-light', 'u26-nogit-session-chat-partial-dark'] as const)(
    '%s names the file that an undo left and takes the other one back',
    async (name) => {
      await mount({ name });

      const band = screen
        .getByText('Restored 1 of 2 files')
        .closest<HTMLElement>('[role="status"]');
      if (band === null) {
        throw new Error('the band is missing');
      }
      screen.getByText("faq.md wasn't touched: its folder is a link now.");
      expect(screen.queryByRole('button', { name: 'Retry' })).toBeNull();
      fireEvent.click(within(band).getByRole('button', { name: 'Undo restore' }));
      await settle();

      expect(screen.queryByText('Restored 1 of 2 files')).toBeNull();
    },
  );

  it('picks the new summary.md and offers to remove it', async () => {
    await mount({ name: 'u26-nogit-changes-added-dark' });

    expect(screen.getByRole('button', { name: /Remove this new file/ })).toBeDefined();
    expect(screen.getByText('# What people told us')).toBeDefined();
  });

  it('shows the folder on the overview with the changes so far', async () => {
    await mount({ name: 'u26-nogit-session-overview-light' });

    screen.getByText('4 files over 3 replies');
    screen.getByRole('button', { name: 'Open folder acme-notes' });
  });

  it('shows the branch of a code folder, and its menu', async () => {
    await mount({ name: 'u26-nogit-session-code-light' });

    expect(screen.getAllByText('main').length).toBeGreaterThan(0);
    screen.getByRole('button', { name: 'More for acme-notes' });
  });

  it('says the folder is missing and offers to choose it', async () => {
    await mount({ name: 'u26-nogit-session-missing-light' });

    screen.getByText('Folder missing');
    screen.getByRole('button', { name: 'Choose folder' });
  });

  it('ends each writing turn in the chat with what it changed', async () => {
    await mount({ name: 'u26-nogit-session-chat-dark' });

    expect(screen.getAllByText('Changed 2 files in acme-notes')).toHaveLength(2);
    expect(screen.getByText('Changed 1 file in acme-notes')).toBeDefined();
  });
});
