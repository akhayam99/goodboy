// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type WorkspaceId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { aSlackBinding } from '../../../../integrations/slack/testing/aSlackBinding';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../store/storyHarness')).dbModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).dbLibModuleMock(),
);

const HARBORLINE = brandId<WorkspaceId>({ value: 'ws-harborline' });
const TITLE = 'Slack threads moved to Team';

let useAppStore: StoryStore;
let TasksMovedNote: typeof import('./index').TasksMovedNote;

beforeAll(async () => {
  useAppStore = await importStore();
  ({ TasksMovedNote } = await import('./index'));
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  localStorage.clear();
  useAppStore.setState({
    workspaceIntegrations: { [HARBORLINE]: [aSlackBinding({ workspaceId: HARBORLINE })] },
  });
});

afterEach(cleanup);

describe('TasksMovedNote', () => {
  it('says where the Slack threads went and opens Team', () => {
    const navigate = vi.fn();
    useAppStore.setState({ navigate });
    render(<TasksMovedNote workspaceId={HARBORLINE} />);

    screen.getByText(TITLE);
    fireEvent.click(screen.getByRole('button', { name: 'Open Team' }));

    expect(navigate).toHaveBeenCalledWith({ studio: { kind: 'team' } });
  });

  it('stays hidden once it was hidden', () => {
    const first = render(<TasksMovedNote workspaceId={HARBORLINE} />);
    fireEvent.click(screen.getByRole('button', { name: 'Hide' }));
    expect(screen.queryByText(TITLE)).toBeNull();
    first.unmount();

    render(<TasksMovedNote workspaceId={HARBORLINE} />);
    expect(screen.queryByText(TITLE)).toBeNull();
  });

  it('says nothing to a workspace without Slack', () => {
    useAppStore.setState({ workspaceIntegrations: {} });
    render(<TasksMovedNote workspaceId={HARBORLINE} />);

    expect(screen.queryByText(TITLE)).toBeNull();
  });
});
