// @vitest-environment happy-dom

import { describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach } from 'vitest';
import { brandId, type ProjectId, type Session, type SessionId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';

type TestStore = {
  sessionProjectMounts: Record<string, ReadonlyArray<unknown>>;
  sessions: ReadonlyArray<Session>;
  navigate: ReturnType<typeof vi.fn>;
};

const h = vi.hoisted((): { store: TestStore } => ({
  store: { sessionProjectMounts: {}, sessions: [], navigate: vi.fn() },
}));

vi.mock('../../../../../store', () => ({
  useAppStore: <T,>(selector: (state: typeof h.store) => T) => selector(h.store),
  useSessionStageInfo: () => ({ stage: 'active', reason: '', attention: null, prState: null }),
}));
vi.mock('../../../session-stage', () => ({
  describeSessionStage: () => ({ label: 'Active', reason: null, tone: 'info', icon: null }),
}));

import { AlsoInNotices } from '../AlsoInNotices';
import { aMountRow } from '../../../central/branches/testing/aMountRow';
import { AlsoInChip } from './AlsoInChip';

const OTHER_SESSION_ID = brandId<SessionId>({ value: 'session-2' });
const PROJECT_ID = brandId<ProjectId>({ value: 'project-1' });
const SECOND_PROJECT_ID = brandId<ProjectId>({ value: 'project-2' });

const otherSession = aSession({ id: OTHER_SESSION_ID, goal: 'Statement backfill' });

afterEach(() => {
  cleanup();
  h.store.sessionProjectMounts = {};
  h.store.sessions = [];
  h.store.navigate = vi.fn();
});

const targets = [
  { projectId: PROJECT_ID, projectName: 'ledger-core', branch: 'ak/shared' },
  { projectId: SECOND_PROJECT_ID, projectName: 'notify-relay', branch: 'ak/shared' },
];

const shared = (sessionId: SessionId) => [
  { projectId: PROJECT_ID, branch: 'ak/shared', sessionId },
  { projectId: SECOND_PROJECT_ID, branch: 'ak/shared', sessionId },
];

describe('AlsoInChip', () => {
  it('renders nothing while the other session is not loaded', () => {
    h.store.sessionProjectMounts = { [OTHER_SESSION_ID]: shared(OTHER_SESSION_ID) };

    const { container } = render(
      <AlsoInChip otherSessionId={OTHER_SESSION_ID} targets={targets} />,
    );

    expect(container.innerHTML).toBe('');
  });

  it('names the other session and navigates to it on click', () => {
    h.store.sessionProjectMounts = {
      [OTHER_SESSION_ID]: [
        { projectId: PROJECT_ID, branch: 'ak/shared', sessionId: OTHER_SESSION_ID },
      ],
    };
    h.store.sessions = [otherSession];

    render(<AlsoInChip otherSessionId={OTHER_SESSION_ID} targets={targets} />);

    screen.getByText('Statement backfill');
    expect(screen.queryByText('ledger-core')).toBeNull();
    fireEvent.click(screen.getByRole('button'));
    expect(h.store.navigate).toHaveBeenCalledWith({
      to: {
        at: 'session',
        sessionId: OTHER_SESSION_ID,
        view: { lens: null, agentId: null, target: null },
      },
    });
  });

  it('names both projects in one chip when the session shares two', () => {
    h.store.sessionProjectMounts = { [OTHER_SESSION_ID]: shared(OTHER_SESSION_ID) };
    h.store.sessions = [otherSession];

    render(<AlsoInChip otherSessionId={OTHER_SESSION_ID} targets={targets} />);

    expect(screen.getAllByRole('button')).toHaveLength(1);
    screen.getByText('ledger-core, notify-relay');
  });
});

const rowOf = (params: { readonly projectId: ProjectId; readonly projectName: string }) => ({
  ...aMountRow({ key: params.projectName, projectName: params.projectName, branch: 'ak/shared' }),
  projectId: params.projectId,
});

describe('AlsoInNotices', () => {
  it('draws one row per other session, naming both projects, when two are shared', () => {
    h.store.sessionProjectMounts = { [OTHER_SESSION_ID]: shared(OTHER_SESSION_ID) };
    h.store.sessions = [otherSession];

    render(
      <AlsoInNotices
        sessionId={brandId<SessionId>({ value: 'session-1' })}
        rows={[
          rowOf({ projectId: PROJECT_ID, projectName: 'ledger-core' }),
          rowOf({ projectId: SECOND_PROJECT_ID, projectName: 'notify-relay' }),
        ]}
      />,
    );

    expect(screen.getAllByRole('button')).toHaveLength(1);
    screen.getByText('ledger-core, notify-relay');
  });
});
