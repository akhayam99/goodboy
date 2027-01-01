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
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn(async () => null) }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { open } from '@tauri-apps/plugin-dialog';
import { getSetting, setSetting } from '@goodboy/db';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../../store/storyHarness';
import type { WorktreePlace } from '../../../../worktree/worktreePlace';
import { SETTING_WORKTREE_PLACES } from '../../../../worktree/worktreePlacesValue';
import { WorktreePlaceRow } from './index';

const FAST = '/Volumes/Fast/worktrees';
const OLD = '/Volumes/Old/worktrees';
const DEFAULT_LINE = 'In each repository, under .goodboy/worktrees';

let useAppStore: StoryStore;

const storedRow = async (): Promise<string | null> =>
  getSetting(storySqlite(), SETTING_WORKTREE_PLACES);

type StoredParams = {
  readonly isThere?: boolean;
  readonly hasLostMark?: boolean;
};

const placeStored = async ({
  isThere = true,
  hasLostMark = false,
}: StoredParams = {}): Promise<WorktreePlace> => {
  const raw = await storedRow();
  const path: string | null = raw === null ? null : JSON.parse(raw).chosen;
  return { path, isThere, hasLostMark, defaultPath: null };
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  vi.mocked(open).mockReset();
  stubStoryInvoke({
    worktree_place: () => placeStored(),
    worktree_places_reload: () => placeStored(),
    worktree_place_prepare: () => FAST,
  });
});

afterEach(cleanup);

const change = async () => fireEvent.click(await screen.findByRole('button', { name: 'Change' }));

describe('the folder for new worktrees', () => {
  it('says where they go by default and offers no way back to it', async () => {
    render(<WorktreePlaceRow />);

    expect(await screen.findByText(DEFAULT_LINE)).toBeDefined();
    expect(screen.queryByRole('button', { name: /Reset/ })).toBeNull();
  });

  it('draws nothing until the folder is read', async () => {
    let answer: (place: WorktreePlace) => void = () => undefined;
    stubStoryInvoke({
      worktree_place: () =>
        new Promise<WorktreePlace>((resolve) => {
          answer = resolve;
        }),
    });
    const { container } = render(<WorktreePlaceRow />);
    expect(container.textContent).toBe('');

    await waitFor(() => {
      answer({ path: FAST, isThere: true, hasLostMark: false, defaultPath: null });
      screen.getByText(FAST);
    });
  });

  it('goes to the folder that was picked, and back to the default without forgetting it', async () => {
    vi.mocked(open).mockResolvedValue(FAST);
    render(<WorktreePlaceRow />);

    await change();
    expect(await screen.findByText(FAST)).toBeDefined();
    expect(JSON.parse((await storedRow()) ?? '')).toEqual({ chosen: FAST, used: [FAST] });

    fireEvent.click(
      screen.getByRole('button', { name: 'Reset Folder for new worktrees to default' }),
    );
    expect(await screen.findByText(DEFAULT_LINE)).toBeDefined();
    expect(JSON.parse((await storedRow()) ?? '')).toEqual({ chosen: null, used: [FAST] });
  });

  it('remembers every folder that was ever used', async () => {
    await setSetting(
      storySqlite(),
      SETTING_WORKTREE_PLACES,
      JSON.stringify({ chosen: OLD, used: [OLD] }),
    );
    vi.mocked(open).mockResolvedValue(FAST);
    render(<WorktreePlaceRow />);
    expect(await screen.findByText(OLD)).toBeDefined();

    await change();
    expect(await screen.findByText(FAST)).toBeDefined();
    expect(JSON.parse((await storedRow()) ?? '')).toEqual({ chosen: FAST, used: [OLD, FAST] });
  });

  it('keeps the folder and gives the reason when the new one is refused, then takes another', async () => {
    const reason = 'That folder is inside a repository. Pick one outside.';
    vi.mocked(open).mockResolvedValue('/code/ledger-core/packages');
    stubStoryInvoke({
      worktree_place: () => placeStored(),
      worktree_places_reload: () => placeStored(),
      worktree_place_prepare: () => {
        throw { kind: 'place_in_repository', message: reason };
      },
    });
    render(<WorktreePlaceRow />);

    await change();
    expect(await screen.findByText(reason)).toBeDefined();
    screen.getByText(DEFAULT_LINE);
    expect(await storedRow()).toBeNull();

    stubStoryInvoke({
      worktree_place: () => placeStored(),
      worktree_places_reload: () => placeStored(),
      worktree_place_prepare: () => FAST,
    });
    await change();
    expect(await screen.findByText(FAST)).toBeDefined();
    expect(screen.queryByText(reason)).toBeNull();
  });

  it('changes nothing when the picker is closed', async () => {
    vi.mocked(open).mockResolvedValue(null);
    render(<WorktreePlaceRow />);

    await change();
    await waitFor(() => expect(open).toHaveBeenCalled());
    screen.getByText(DEFAULT_LINE);
    expect(await storedRow()).toBeNull();
  });

  it('asks to choose a folder again when it is there but lost its mark, and takes the same one', async () => {
    await setSetting(
      storySqlite(),
      SETTING_WORKTREE_PLACES,
      JSON.stringify({ chosen: FAST, used: [FAST] }),
    );
    vi.mocked(open).mockResolvedValue(FAST);
    stubStoryInvoke({
      worktree_place: () => placeStored({ isThere: false, hasLostMark: true }),
      worktree_places_reload: () => placeStored(),
      worktree_place_prepare: () => FAST,
    });
    render(<WorktreePlaceRow />);
    const asked = 'Choose this folder again to keep using it.';
    expect((await screen.findByRole('status')).textContent).toBe(asked);

    await change();

    await waitFor(() => expect(screen.queryByRole('status')).toBeNull());
    screen.getByText(FAST);
    expect(JSON.parse((await storedRow()) ?? '')).toEqual({ chosen: FAST, used: [FAST] });
  });

  it('says it when the disk of the folder is away', async () => {
    stubStoryInvoke({
      worktree_place: () => ({ path: FAST, isThere: false, hasLostMark: false, defaultPath: null }),
    });
    render(<WorktreePlaceRow />);

    expect(await screen.findByText(FAST)).toBeDefined();
    expect(screen.getByRole('status').textContent).toBe(
      "This folder isn't there now. Connect its disk or change the folder.",
    );
  });

  it('reads the folder again when another window changes it', async () => {
    render(<WorktreePlaceRow />);
    expect(await screen.findByText(DEFAULT_LINE)).toBeDefined();
    const value = JSON.stringify({ chosen: FAST, used: [FAST] });
    await setSetting(storySqlite(), SETTING_WORKTREE_PLACES, value);

    useAppStore.setState({ settings: { [SETTING_WORKTREE_PLACES]: value } });

    expect(await screen.findByText(FAST)).toBeDefined();
  });
});
