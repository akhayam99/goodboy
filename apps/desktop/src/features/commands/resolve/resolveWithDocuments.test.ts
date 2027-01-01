// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../store/storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { listArtifactsForSessions } from '@goodboy/db';
import { nextAgentId } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryReportArtifact,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { sessionOf } from '../../workspace/testing/sessionColumn';
import { resolveWithDocuments } from './resolveWithDocuments';

const SESSION = sessionOf({ goal: 'Read the ledger export' });
const REPORT = buildStoryReportArtifact({
  sessionId: SESSION.id,
  agentId: nextAgentId(),
  title: 'Ledger findings',
});

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  vi.mocked(listArtifactsForSessions).mockClear().mockResolvedValue([REPORT]);
  store.setState({ sessions: [SESSION], sessionArtifacts: {} });
});

type AskParams = {
  readonly kind: 'artifact' | 'session';
  readonly spoken: string;
};

const ask = ({ kind, spoken }: AskParams) =>
  resolveWithDocuments({
    schema: { target: { kind } },
    raw: { target: { spoken } },
    picked: {},
    outcomes: [],
    screen: { sessionId: null },
    risk: 'read',
    state: store.getState(),
  });

describe('a document named by voice', () => {
  it('is found in a session nobody opened in this launch', async () => {
    expect(await ask({ kind: 'artifact', spoken: 'ledger findings' })).toMatchObject({
      kind: 'resolved',
      args: { target: REPORT.id },
    });
  });

  it('reads no document for a command that names none', async () => {
    await ask({ kind: 'session', spoken: 'ledger export' });

    expect(listArtifactsForSessions).not.toHaveBeenCalled();
  });
});
