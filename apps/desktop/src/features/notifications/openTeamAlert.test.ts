// @vitest-environment happy-dom
import type { Notification } from '@goodboy/db';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import { teamThreadKeyOf } from '../../store/slices/team/teamThreadKeyOf';
import { openTeamAlert } from './openTeamAlert';

const HERE = brandId<WorkspaceId>({ value: 'ws-harborline' });
const THERE = brandId<WorkspaceId>({ value: 'ws-northwind' });
const THREAD = { channelId: 'C1', threadTs: '1700000000.000100' };

let useAppStore: StoryStore;

type PlaceParams = {
  readonly workspaceId: WorkspaceId;
};

const alertOf = ({ workspaceId }: PlaceParams): Pick<Notification, 'action'> => ({
  action: { kind: 'open-team-thread', workspaceId, ...THREAD, reasonTs: THREAD.threadTs },
});

const placeIn = ({ workspaceId }: PlaceParams): string => {
  const stack = useAppStore.getState().navigation[workspaceId];
  return JSON.stringify(stack?.entries[stack.index] ?? null);
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    currentWorkspaceId: HERE,
    navigation: {},
    workspaces: [
      buildStoryWorkspace({ id: HERE, name: 'Harborline', slug: 'harborline' }),
      buildStoryWorkspace({ id: THERE, name: 'Northwind', slug: 'northwind' }),
    ],
  });
});

describe('a line of Team in the bell', () => {
  it('opens its thread', () => {
    expect(openTeamAlert({ notification: alertOf({ workspaceId: HERE }) })).toBe(true);

    expect(placeIn({ workspaceId: HERE })).toContain('"team"');
    expect(placeIn({ workspaceId: HERE })).toContain(THREAD.threadTs);
  });

  it('opens the thread of an analysis with the column beside it', () => {
    const action = { kind: 'open-team-look', workspaceId: HERE, ...THREAD } as const;

    expect(openTeamAlert({ notification: { action } })).toBe(true);

    expect(placeIn({ workspaceId: HERE })).toContain(THREAD.threadTs);
    const { teamAsides } = useAppStore.getState();
    expect(teamAsides[teamThreadKeyOf({ workspaceId: HERE, ...THREAD })]?.isOpen).toBe(true);
  });

  it('opens its own workspace first', async () => {
    const openWorkspace = vi.fn(async () => {
      useAppStore.setState({ currentWorkspaceId: THERE });
      return { kind: 'opened' } as const;
    });
    useAppStore.setState({ openWorkspace });
    openTeamAlert({ notification: alertOf({ workspaceId: THERE }) });

    await vi.waitFor(() => expect(placeIn({ workspaceId: THERE })).toContain(THREAD.threadTs));
    expect(openWorkspace).toHaveBeenCalledWith({
      id: THERE,
      title: 'Northwind',
      onRunning: 'new-window',
    });
    expect(placeIn({ workspaceId: HERE })).not.toContain(THREAD.threadTs);
  });

  it('says so when that workspace does not open', async () => {
    const reportError = vi.fn(async () => undefined);
    useAppStore.setState({
      reportError,
      openWorkspace: vi.fn(async () => {
        throw new Error('database is locked');
      }),
    });
    openTeamAlert({ notification: alertOf({ workspaceId: THERE }) });

    await vi.waitFor(() =>
      expect(reportError).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Couldn't open this workspace" }),
      ),
    );
    expect(placeIn({ workspaceId: HERE })).not.toContain(THREAD.threadTs);
  });

  it('leaves every other line alone', () => {
    expect(openTeamAlert({ notification: { action: null } })).toBe(false);
  });
});
