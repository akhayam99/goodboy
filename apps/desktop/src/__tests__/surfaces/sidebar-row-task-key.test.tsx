// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../store/storyHarness')).dbModuleMock());
vi.mock('../../shared/lib/db', async () =>
  (await import('../../store/storyHarness')).dbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { brandId, type IsoDateTime, type Session, type SessionId } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import { seedSessionMarks } from '../../app/components/MockScene/scenes/testing/sessionMarksSeed';
import { PinnedSessionRow } from '../../features/workspace/components/PinnedSessions/PinnedSessionRow';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  localStorage.clear();
  seedSessionMarks();
});

afterEach(cleanup);

type LinkParams = {
  readonly session: Session;
  readonly identifier: string;
};

const linkTask = ({ session, identifier }: LinkParams): Session => {
  const sessionId = brandId<SessionId>({ value: session.id });
  const linked: Session = { ...session, goal: `[${identifier}] Payout export for large merchants` };
  useAppStore.setState((state) => ({
    sessions: state.sessions.map((each) => (each.id === session.id ? linked : each)),
    sessionExternalTasks: {
      ...state.sessionExternalTasks,
      [sessionId]: [
        {
          sessionId,
          provider: 'linear',
          externalId: 'issue-har-41',
          identifier,
          url: 'https://linear.app/harborline/issue/HAR-41',
          title: 'Payout export for large merchants',
          createdAt: brandId<IsoDateTime>({ value: '2026-12-01T09:00:00.000Z' }),
        },
      ],
    },
  }));
  return linked;
};

describe('the sidebar session row', () => {
  it('shows the linked task key before the title, as the session head does', () => {
    const first = useAppStore.getState().sessions[0];
    if (first === undefined) {
      throw new Error('the seed holds no session');
    }
    const session = linkTask({ session: first, identifier: 'HAR-41' });

    render(<PinnedSessionRow session={session} isCurrent={false} kind="open" />);

    const row = screen.getByRole('button', { name: /HAR-41 Payout export for large merchants/ });
    expect(row.textContent).toContain('HAR-41 Payout export for large merchants');
    expect(row.textContent).not.toContain('[HAR-41]');
  });
});
