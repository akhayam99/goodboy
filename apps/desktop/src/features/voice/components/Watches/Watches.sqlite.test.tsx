// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { listVoiceWatches, saveVoiceWatch } from '@goodboy/db/voice-watches';
import { brandId, type VoiceWatchRecord, type WorkspaceId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  injectDbFault,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  type StoryStore,
} from '../../../../store/storyHarness';
import { turnEntryOf } from '../../turnEntryOf';
import { turnsStateOf } from '../../turnsStateOf';
import { WatchCount } from './WatchCount';
import { WatchList } from './WatchList';
import { WatchTurn } from './WatchTurn';

const HARBORLINE = brandId<WorkspaceId>({ value: 'ws-harborline' });
const HOUR = 60 * 60 * 1000;

let store: StoryStore;

const watchOf = (id: string, kind: string, label: string): VoiceWatchRecord => ({
  id,
  turnId: 'turn-earlier',
  workspaceId: HARBORLINE,
  condition: {
    kind,
    ref: { kind: 'pullRequest', id: `payments-api#${label}`, label: `#${label}` },
    expectedSha: 'a1b2c3d',
  },
  thenStep: null,
  state: 'waiting',
  expiresAt: new Date(Date.now() + 5 * HOUR).toISOString(),
  createdAt: new Date(Date.now() - HOUR).toISOString(),
});

const plant = async (watch: VoiceWatchRecord): Promise<void> => {
  await saveVoiceWatch({ db: storySqlite(), record: watch });
  store.setState({ voiceWatches: { ...store.getState().voiceWatches, [watch.id]: watch } });
};

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  await storySqlite().execute(
    'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, 1, 1)',
    [HARBORLINE, 'Harborline', 'harborline'],
  );
  await storySqlite().execute(
    `INSERT INTO voice_turns (id, workspace_id, origin, source, said, languages, place, status, outcome, is_tainted, steps, items, created_at, updated_at)
     VALUES ('turn-earlier', ?, 'user', 'typed', 'earlier', '[]', '{"label":"","refs":[]}', 'done', 'done', 0, '[]', '[]', 1, 1)`,
    [HARBORLINE],
  );
  store.setState({ voiceWatches: {} });
});

afterEach(() => {
  cleanup();
});

describe('the watch count', () => {
  it('is hidden at zero and says how many are open otherwise', async () => {
    const { container } = render(
      <WatchCount workspaceId={HARBORLINE} isOpen={false} onToggle={() => undefined} />,
    );
    expect(container.textContent).toBe('');

    await plant(watchOf('w-1', 'checksPassed', '318'));
    await plant(watchOf('w-2', 'prMerged', '57'));
    store.setState({
      voiceWatches: {
        ...store.getState().voiceWatches,
        'w-2': { ...watchOf('w-2', 'prMerged', '57'), state: 'stopped' },
      },
    });

    expect(await screen.findByRole('button', { name: '1 watching' })).toBeTruthy();
  });

  it('opens the list when pressed', async () => {
    await plant(watchOf('w-1', 'checksPassed', '318'));
    const onToggle = vi.fn();
    render(<WatchCount workspaceId={HARBORLINE} isOpen={false} onToggle={onToggle} />);

    fireEvent.click(await screen.findByRole('button', { name: '1 watching' }));

    expect(onToggle).toHaveBeenCalledTimes(1);
  });
});

describe('the watch list', () => {
  it('stops one watch in the database and takes it off the list', async () => {
    await plant(watchOf('w-1', 'checksPassed', '318'));
    await plant(watchOf('w-2', 'prMerged', '57'));
    render(<WatchList workspaceId={HARBORLINE} />);

    fireEvent.click(await screen.findByRole('button', { name: 'Stop watching #318' }));

    await waitFor(() => expect(screen.queryByText(/checks of #318/)).toBeNull());
    expect(screen.getByText('Waiting for #57 to be merged')).toBeTruthy();
    const rows = await listVoiceWatches({ db: storySqlite(), workspaceId: HARBORLINE });
    expect(rows.map((row) => `${row.id}:${row.state}`).sort()).toEqual([
      'w-1:stopped',
      'w-2:waiting',
    ]);
  });

  it('keeps the watch on the list when the stop fails', async () => {
    await plant(watchOf('w-1', 'checksPassed', '318'));
    render(<WatchList workspaceId={HARBORLINE} />);
    injectDbFault({ match: /UPDATE voice_watches/, message: 'disk is full' });

    fireEvent.click(await screen.findByRole('button', { name: 'Stop watching #318' }));

    await waitFor(() =>
      expect(screen.getByText('Waiting for the checks of #318 to pass')).toBeTruthy(),
    );
    expect(store.getState().voiceWatches['w-1']?.state).toBe('waiting');
  });

  it('says nothing is watched when the list is empty', () => {
    render(<WatchList workspaceId={HARBORLINE} />);

    expect(screen.getByText('Nothing is being watched.')).toBeTruthy();
  });
});

describe('the watch turn', () => {
  const turn = (origin: 'watch' | 'user') =>
    turnEntryOf({
      id: `turn-${origin}`,
      said: 'Checks of #318 passed.',
      source: 'typed',
      origin,
      outcome: 'done',
      status: 'done',
      steps: [],
      place: { label: 'Tasks', refs: [] },
      createdAt: new Date().toISOString(),
    });

  it('shows the line the app wrote and where the developer was', () => {
    store.setState(turnsStateOf({ entries: [turn('watch')] }));
    render(<WatchTurn id="turn-watch" />);

    expect(screen.getByText('Checks of #318 passed.')).toBeTruthy();
    expect(screen.getByText(/you are on Tasks/)).toBeTruthy();
  });

  it('draws nothing for a turn the developer started', () => {
    store.setState(turnsStateOf({ entries: [turn('user')] }));
    const { container } = render(<WatchTurn id="turn-user" />);

    expect(container.textContent).toBe('');
  });
});
