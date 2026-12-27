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
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { insertSession, insertTurnEventsBatch, insertWorkspace } from '@goodboy/db';
import { brandId, type IsoDateTime, type ProviderRunId, type TurnEvent } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  importStore,
  injectDbFault,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { AutoTreeView } from '../../../../store/slices/auto-view/state';
import { FIXTURE_ROOT, FIXTURE_SESSION, aView } from '../../../auto/testing/autoViewFixtures';
import { useLeadSpeeches } from '.';

const session = aSession({ id: FIXTURE_SESSION });

let useAppStore: StoryStore;

type SayParams = {
  readonly text: string;
};

const saidOf = ({ text }: SayParams): TurnEvent => ({
  kind: 'assistant_text',
  runId: brandId<ProviderRunId>({ value: `run-${text}` }),
  delta: text,
  at: brandId<IsoDateTime>({ value: '2026-10-13T12:04:00.000Z' }),
});

const say = ({ text }: SayParams): Promise<void> =>
  insertTurnEventsBatch(storySqlite(), [
    { id: text, sessionId: FIXTURE_SESSION, agentId: FIXTURE_ROOT, event: saidOf({ text }) },
  ]);

type ViewParams = {
  readonly updatedAt: number;
};

const viewsOf = ({ updatedAt }: ViewParams): ReadonlyArray<AutoTreeView> => {
  const view = aView({});
  return [{ ...view, tree: { ...view.tree, updatedAt } }];
};

const mount = () => {
  const { result, rerender } = renderHook(
    ({ views }: { readonly views: ReadonlyArray<AutoTreeView> }) => useLeadSpeeches({ views }),
    { initialProps: { views: viewsOf({ updatedAt: 1 }) } },
  );
  const speech = () => result.current.get(FIXTURE_ROOT);
  return {
    speech,
    texts: () => speech()?.texts.map(({ text }) => text),
    changeRun: (params: ViewParams) => rerender({ views: viewsOf(params) }),
  };
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  await insertWorkspace({
    db,
    workspace: buildStoryWorkspace({ id: session.workspaceId, name: 'Harborline' }),
  });
  await insertSession(db, session);
  await db.execute(
    `INSERT INTO agents (id, session_id, ordinal, name, status) VALUES (?, ?, 0, 'Lead', 'completed')`,
    [FIXTURE_ROOT, FIXTURE_SESSION],
  );
  await say({ text: 'It is fixed.' });
});

afterEach(cleanup);

describe('useLeadSpeeches', () => {
  it('reads what a Lead said without loading its chat, and again when the run changes', async () => {
    const { speech, texts, changeRun } = mount();
    expect(speech()?.missing).toBe('reading');
    await waitFor(() => expect(texts()).toEqual(['It is fixed.']));
    expect(useAppStore.getState().transcripts[FIXTURE_ROOT]).toBeUndefined();

    await say({ text: 'And tested.' });
    changeRun({ updatedAt: 2 });

    await waitFor(() => expect(texts()).toEqual(['It is fixed.', 'And tested.']));
  });

  it('keeps what it had when a read fails, says so, and reads again at the next change', async () => {
    const { speech, texts, changeRun } = mount();
    await waitFor(() => expect(texts()).toEqual(['It is fixed.']));

    injectDbFault({ match: /FROM turn_events/ });
    changeRun({ updatedAt: 2 });
    await waitFor(() => expect(speech()?.missing).toBe('failed'));
    expect(texts()).toEqual(['It is fixed.']);

    changeRun({ updatedAt: 2 });
    await waitFor(() => expect(speech()?.missing).toBe('gone'));
  });

  it('uses the chat that is already in memory', () => {
    useAppStore.setState({
      transcripts: { [FIXTURE_ROOT]: [saidOf({ text: 'From memory.' })] },
    });

    expect(mount().texts()).toEqual(['From memory.']);
  });
});
