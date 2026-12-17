import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import { paneDropRegistry, type PaneDropTarget, type PaneNode } from '@goodboy/ui';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { stagePaneEntries } from './stagePaneEntries';

const HARBORLINE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const LEDGER = brandId<SessionId>({ value: 'session-ledger-core' });
const NOTIFY = brandId<SessionId>({ value: 'session-notify-relay' });

const TREE: PaneNode = {
  kind: 'split',
  axis: 'row',
  weights: [1, 1],
  children: [
    { kind: 'leaf', id: LEDGER },
    { kind: 'leaf', id: NOTIFY },
  ],
};

const onDrop = vi.fn(async () => true);

let useAppStore: StoryStore;
let unregister: (() => void) | null = null;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  onDrop.mockClear();
  useAppStore.setState({
    sessions: [
      aSession({ id: LEDGER, goal: 'Ledger core' }),
      aSession({ id: NOTIFY, goal: 'Notify relay' }),
    ],
  });
  const target: PaneDropTarget = {
    cells: () => [
      { id: LEDGER, rect: { x: 0, y: 0, width: 400, height: 300 } },
      { id: NOTIFY, rect: { x: 408, y: 0, width: 400, height: 300 } },
    ],
    stage: () => ({ x: 0, y: 0, width: 808, height: 300 }),
    judge: () => ({ isAllowed: true, label: 'Open beside Notify relay' }),
    landing: () => null,
    element: () => null,
    onDrop,
  };
  unregister = paneDropRegistry.register({ target });
});

afterEach(() => {
  unregister?.();
  unregister = null;
});

const entriesOf = ({ maximizedId }: { readonly maximizedId: SessionId | null }) =>
  stagePaneEntries({ tree: TREE, workspaceId: HARBORLINE, maximizedId });

describe('the move entries of the stage in the palette', () => {
  it('has one Move entry per session on the stage', () => {
    expect(entriesOf({ maximizedId: null }).map((entry) => entry.label)).toEqual([
      expect.stringMatching(/^Move .+…$/),
      expect.stringMatching(/^Move .+…$/),
    ]);
  });

  it('has none with a single session', () => {
    expect(
      stagePaneEntries({
        tree: { kind: 'leaf', id: LEDGER },
        workspaceId: HARBORLINE,
        maximizedId: null,
      }),
    ).toEqual([]);
  });

  it('lists the valid targets by the sentence of their chip and drops on the one picked', () => {
    const step = entriesOf({ maximizedId: null })[0]?.step?.();

    expect(step?.entries.length).toBeGreaterThan(0);
    expect(step?.entries.every((entry) => entry.label === 'Open beside Notify relay')).toBe(true);

    step?.entries[0]?.run();

    expect(onDrop).toHaveBeenCalledTimes(1);
  });

  it('asks to restore first when a panel is maximized', () => {
    const step = entriesOf({ maximizedId: LEDGER })[0]?.step?.();

    expect(step?.entries.map((entry) => entry.label)).toEqual(['Restore to move this panel']);
  });
});
