// @vitest-environment node
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { aWorkspace } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../storyHarness';

const h = vi.hoisted(() => ({
  setWorkspaceDetails: vi.fn(async (_params: unknown): Promise<void> => undefined),
}));

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../storyHarness')).dbModuleMock({
    setWorkspaceDetails: h.setWorkspaceDetails,
  }),
);

const HARBORLINE = aWorkspace({ name: 'Harborline', slug: 'harborline' });
const DESCRIPTION = 'Payments platform: ledger, public API and merchant notices';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  h.setWorkspaceDetails.mockReset();
  h.setWorkspaceDetails.mockImplementation(async () => undefined);
  useAppStore.setState({ workspaces: [HARBORLINE] });
});

const stored = () => useAppStore.getState().workspaces.find((w) => w.id === HARBORLINE.id);

describe('updateWorkspaceDetails', () => {
  it('saves the line and the audience under the workspace id, then shows them', async () => {
    await useAppStore.getState().updateWorkspaceDetails({
      workspaceId: HARBORLINE.id,
      name: ' Harborline ',
      description: `  ${DESCRIPTION} `,
      audience: 'client',
    });

    const written = h.setWorkspaceDetails.mock.calls[0]?.[0];
    expect(written).toMatchObject({
      id: HARBORLINE.id,
      name: 'Harborline',
      description: DESCRIPTION,
      audience: 'client',
    });
    expect(stored()?.description).toBe(DESCRIPTION);
    expect(stored()?.audience).toBe('client');
  });

  it('clears both facts back to nothing', async () => {
    useAppStore.setState({
      workspaces: [{ ...HARBORLINE, description: DESCRIPTION, audience: 'team' }],
    });

    await useAppStore.getState().updateWorkspaceDetails({
      workspaceId: HARBORLINE.id,
      name: 'Harborline',
      description: '   ',
      audience: null,
    });

    expect(stored()?.description).toBeUndefined();
    expect(stored()?.audience).toBeUndefined();
    expect(h.setWorkspaceDetails.mock.calls[0]?.[0]).toMatchObject({
      description: null,
      audience: null,
    });
  });

  it('keeps the old values and throws the error when the save fails', async () => {
    useAppStore.setState({
      workspaces: [{ ...HARBORLINE, description: DESCRIPTION, audience: 'team' }],
    });
    h.setWorkspaceDetails.mockRejectedValueOnce(new Error('database is locked'));

    await expect(
      useAppStore.getState().updateWorkspaceDetails({
        workspaceId: HARBORLINE.id,
        name: 'Northwind',
        description: 'Something else',
        audience: 'personal',
      }),
    ).rejects.toThrow('database is locked');

    expect(stored()?.name).toBe('Harborline');
    expect(stored()?.description).toBe(DESCRIPTION);
    expect(stored()?.audience).toBe('team');
  });

  it('refuses a line over 80 characters before any write', async () => {
    await expect(
      useAppStore.getState().updateWorkspaceDetails({
        workspaceId: HARBORLINE.id,
        name: 'Harborline',
        description: 'x'.repeat(81),
        audience: null,
      }),
    ).rejects.toThrow('keep it under 80 characters');

    expect(h.setWorkspaceDetails).not.toHaveBeenCalled();
  });

  it('keeps a change made to the workspace while the save was in flight', async () => {
    let release: () => void = () => undefined;
    h.setWorkspaceDetails.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    );
    const saving = useAppStore.getState().updateWorkspaceDetails({
      workspaceId: HARBORLINE.id,
      name: 'Harborline',
      description: DESCRIPTION,
      audience: 'client',
    });

    useAppStore.setState({ workspaces: [{ ...HARBORLINE, slug: 'harborline-ledger' }] });
    release();
    await saving;

    expect(stored()?.slug).toBe('harborline-ledger');
    expect(stored()?.description).toBe(DESCRIPTION);
  });

  it('leaves the list alone when the workspace was removed while the save was in flight', async () => {
    let release: () => void = () => undefined;
    h.setWorkspaceDetails.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    );
    const saving = useAppStore.getState().updateWorkspaceDetails({
      workspaceId: HARBORLINE.id,
      name: 'Harborline',
      description: DESCRIPTION,
      audience: null,
    });

    useAppStore.setState({ workspaces: [] });
    release();
    await saving;

    expect(useAppStore.getState().workspaces).toEqual([]);
  });

  it('drops the answer of an older save when a newer save was started', async () => {
    const releases: Array<() => void> = [];
    h.setWorkspaceDetails.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          releases.push(resolve);
        }),
    );
    const first = useAppStore.getState().updateWorkspaceDetails({
      workspaceId: HARBORLINE.id,
      name: 'Harborline',
      description: 'First line',
      audience: 'client',
    });
    const second = useAppStore.getState().updateWorkspaceDetails({
      workspaceId: HARBORLINE.id,
      name: 'Harborline',
      description: 'Second line',
      audience: 'team',
    });

    releases[1]?.();
    await second;
    expect(stored()?.description).toBe('Second line');

    releases[0]?.();
    await first;
    expect(stored()?.description).toBe('Second line');
    expect(stored()?.audience).toBe('team');
  });
});
