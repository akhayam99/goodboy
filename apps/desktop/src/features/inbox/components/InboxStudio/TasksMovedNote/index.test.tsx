// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type IsoDateTime, type WorkspaceId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { aSlackBinding } from '../../../../integrations/slack/testing/aSlackBinding';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

const HARBORLINE = brandId<WorkspaceId>({ value: 'ws-harborline' });
const TEAM_CAME = '2026-12-01T10:00:00.000Z';
const TITLE = 'Slack threads moved to Team';

let useAppStore: StoryStore;
let TasksMovedNote: typeof import('./index').TasksMovedNote;

beforeAll(async () => {
  useAppStore = await importStore();
  ({ TasksMovedNote } = await import('./index'));
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  await storySqlite().execute('UPDATE schema_version SET applied_at = ? WHERE version = 273', [
    Date.parse(TEAM_CAME),
  ]);
  localStorage.clear();
  useAppStore.setState({
    workspaceIntegrations: { [HARBORLINE]: [aSlackBinding({ workspaceId: HARBORLINE })] },
  });
});

afterEach(cleanup);

const settled = () =>
  waitFor(() => expect(useAppStore.getState().teamCameAt).toBe(Date.parse(TEAM_CAME)));

describe('TasksMovedNote', () => {
  it('says where the Slack threads went and opens Team', async () => {
    const navigate = vi.fn();
    useAppStore.setState({ navigate });
    render(<TasksMovedNote workspaceId={HARBORLINE} />);

    await screen.findByText(TITLE);
    fireEvent.click(screen.getByRole('button', { name: 'Open Team' }));

    expect(navigate).toHaveBeenCalledWith({ studio: { kind: 'team' } });
  });

  it('stays hidden once it was hidden', async () => {
    const first = render(<TasksMovedNote workspaceId={HARBORLINE} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Hide' }));
    expect(screen.queryByText(TITLE)).toBeNull();
    first.unmount();

    render(<TasksMovedNote workspaceId={HARBORLINE} />);
    await settled();
    expect(screen.queryByText(TITLE)).toBeNull();
  });

  it('says nothing to who connected Slack when Team was already here', async () => {
    const binding = aSlackBinding({ workspaceId: HARBORLINE });
    const createdAt = brandId<IsoDateTime>({ value: '2026-12-02T10:00:00.000Z' });
    useAppStore.setState({ workspaceIntegrations: { [HARBORLINE]: [{ ...binding, createdAt }] } });
    render(<TasksMovedNote workspaceId={HARBORLINE} />);
    await settled();

    expect(screen.queryByText(TITLE)).toBeNull();
  });

  it('says nothing to a workspace without Slack', async () => {
    await useAppStore.getState().loadTeamCameAt();
    useAppStore.setState({ workspaceIntegrations: {} });
    render(<TasksMovedNote workspaceId={HARBORLINE} />);

    expect(screen.queryByText(TITLE)).toBeNull();
  });
});
