// @vitest-environment happy-dom
import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { insertArtifact, writeArtifactRevision } from '@goodboy/db';
import {
  AUTO_SEED_ROOT,
  AUTO_SEED_SESSION,
  seedAutoSession,
} from '@goodboy/db/test-helpers/auto-seeds';
import { brandId, type ArtifactId, type ImplementationCluster } from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  type StoryStore,
} from '../../../../store/storyHarness';
import { aPlan } from '../../../../test/planFixtures';
import { PlanStepList } from '.';

const PLAN_ID = brandId<ArtifactId>({ value: 'plan-retry-safe' });
const STORE: ImplementationCluster = {
  id: '1',
  title: 'Store the event id with each credit',
  instructions: 'Add a unique key',
};
const LEDGER: ImplementationCluster = {
  id: '2',
  title: 'Check that the ledger keeps one posting',
  instructions: 'Read ledger-core',
};
const TOGETHER: ImplementationCluster = {
  id: '3',
  title: 'Test two that arrive at the same moment',
  instructions: 'Send both at once',
};
const FIRST = [STORE, LEDGER];
const SECOND = [STORE, { ...LEDGER, instructions: 'Read ledger-core and its export' }, TOGETHER];

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const db = await openStorySqlite();
  await seedAutoSession({ db });
  await insertArtifact({
    db,
    input: {
      id: PLAN_ID,
      sessionId: AUTO_SEED_SESSION,
      agentId: AUTO_SEED_ROOT,
      kind: 'plan',
      schemaVersion: 1,
      title: 'Retry-safe credits',
      sourceFormat: 'markdown',
      sourceText: '# Plan v1',
      metadata: { clusters: FIRST },
    },
  });
});

afterEach(cleanup);

const change = (): Promise<unknown> =>
  writeArtifactRevision({
    db: storySqlite(),
    artifactId: PLAN_ID,
    expectedRevision: 1,
    author: 'agent',
    title: 'Retry-safe credits',
    sourceText: '# Plan v2',
    metadata: { clusters: SECOND },
    nowMs: 2,
  });

type ShowParams = {
  readonly revision: number;
  readonly steps: ReadonlyArray<ImplementationCluster>;
};

const show = ({ revision, steps }: ShowParams): void => {
  useAppStore.setState({
    sessionPlans: {
      [AUTO_SEED_SESSION]: [
        aPlan({ id: PLAN_ID, sessionId: AUTO_SEED_SESSION, clusters: [...steps] }),
      ],
    },
  });
  render(<PlanStepList sessionId={AUTO_SEED_SESSION} artifactId={PLAN_ID} revision={revision} />);
};

const rowOf = ({ title }: ImplementationCluster) => {
  const row = screen.getByText(title).closest('li');
  if (row === null) {
    throw new Error(`no step ${title}`);
  }
  return within(row);
};

describe('the steps of a plan', () => {
  it('marks the new step and the changed one of plan 2, and leaves the third alone', async () => {
    await change();
    show({ revision: 2, steps: SECOND });

    expect(await rowOf(TOGETHER).findByText('New')).toBeDefined();
    expect(rowOf(LEDGER).getByText('Changed')).toBeDefined();
    expect(rowOf(STORE).queryByText(/New|Changed/)).toBeNull();
  });

  it('marks nothing on a first plan', async () => {
    show({ revision: 1, steps: FIRST });

    await screen.findByText(STORE.title);
    expect(screen.queryByText(/^(New|Changed)$/)).toBeNull();
  });

  it('marks nothing when the version before cannot be read', async () => {
    const read = vi.spyOn(storySqlite(), 'select').mockRejectedValue(new Error('locked'));
    show({ revision: 2, steps: SECOND });

    await vi.waitFor(() => expect(read).toHaveBeenCalled());
    await screen.findByText(TOGETHER.title);
    expect(screen.queryByText(/^(New|Changed)$/)).toBeNull();
    read.mockRestore();
  });
});
