// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { anAgent } from '@goodboy/types/testing';
import { brandId, type AgentId } from '@goodboy/types';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { FIXTURE_SESSION } from '../../../../auto/testing/autoViewFixtures';
import { MemoryNoteRow } from '.';

const LEAD = brandId<AgentId>({ value: 'agent-lead' });
const SCOUT = brandId<AgentId>({ value: 'agent-scout' });
const MOVED = 'Moved to Codex. It goes on from the plan.';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

describe('MemoryNoteRow', () => {
  it('opens the notes the Lead goes on from, and only for the Lead', () => {
    const openDrawer = vi.fn();
    useAppStore.setState({
      openDrawer,
      sessionPhaseRuns: {
        [FIXTURE_SESSION]: [
          anAgent({ id: LEAD, sessionId: FIXTURE_SESSION, kind: 'auto' }),
          anAgent({ id: SCOUT, sessionId: FIXTURE_SESSION, kind: 'scout' }),
        ],
      },
    });
    const { rerender } = render(
      <MemoryNoteRow message={MOVED} sessionId={FIXTURE_SESSION} agentId={LEAD} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Notes' }));
    expect(openDrawer).toHaveBeenCalledWith({
      kind: 'lead-notes',
      sessionId: FIXTURE_SESSION,
      payload: null,
    });

    rerender(<MemoryNoteRow message={MOVED} sessionId={FIXTURE_SESSION} agentId={SCOUT} />);
    expect(screen.getByTestId('transcript-memory-note').textContent).toBe(MOVED);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
