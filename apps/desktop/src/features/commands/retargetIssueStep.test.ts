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

import { brandId, type IsoDateTime } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import { retargetIssueStep } from './retargetIssueStep';

const S = aSession({ goal: 'Retry webhooks without double credit' });

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    sessions: [S],
    sessionExternalTasks: {
      [S.id]: [
        {
          sessionId: S.id,
          provider: 'linear',
          externalId: 'har-42',
          identifier: 'HAR-42',
          url: 'https://linear.app/harborline/issue/HAR-42',
          title: 'Retry webhooks without double credit',
          createdAt: brandId<IsoDateTime>({ value: '2026-12-15T09:00:00.000Z' }),
        },
      ],
    },
  });
});

type SayParams = {
  readonly commandId: string;
  readonly name: string;
  readonly spoken: string;
};

const retarget = ({ commandId, name, spoken }: SayParams) =>
  retargetIssueStep({
    step: { commandId, args: { [name]: { spoken } } },
    state: store.getState(),
  });

describe('a guessed issue step lands on the command that owns the key', () => {
  it('opens a tracker issue that is not linked to a session as an issue', () => {
    expect(retarget({ commandId: 'task.open', name: 'task', spoken: 'NW-42' })).toEqual({
      commandId: 'record.open',
      args: { record: { spoken: 'NW-42' } },
    });
  });

  it('opens a key linked to the session as its linked task', () => {
    expect(retarget({ commandId: 'record.open', name: 'record', spoken: 'HAR-42' })).toEqual({
      commandId: 'task.open',
      args: { task: { spoken: 'HAR-42' } },
    });
  });

  it('opens the session of an issue key instead of a session named like a key', () => {
    expect(retarget({ commandId: 'session.open', name: 'session', spoken: 'NW-43' })).toEqual({
      commandId: 'record.openSession',
      args: { record: { spoken: 'NW-43' } },
    });
  });

  it('leaves a start from an issue to its command, which knows the session of its record', () => {
    const step = {
      commandId: 'record.launch',
      args: { record: { spoken: 'HAR-42' }, project: { spoken: 'payments-api' } },
    };

    expect(retargetIssueStep({ step, state: store.getState() })).toEqual(step);
  });

  it('reads a start that names only a key as a start from that issue', () => {
    expect(
      retargetIssueStep({
        step: { commandId: 'session.start', args: { goal: 'il task NW-42' } },
        state: store.getState(),
      }),
    ).toEqual({ commandId: 'record.launch', args: { record: { spoken: 'NW-42' } } });
    expect(
      retargetIssueStep({
        step: { commandId: 'session.create', args: { project: { spoken: 'HAR-42' } } },
        state: store.getState(),
      }),
    ).toEqual({ commandId: 'record.launch', args: { record: { spoken: 'HAR-42' } } });
  });

  it('keeps the condition of a step it moves to the other command', () => {
    const moved = retargetIssueStep({
      step: {
        commandId: 'task.open',
        args: { task: { spoken: 'NW-42' } },
        onlyIf: { index: 0, outcome: 'failed' },
      },
      state: store.getState(),
    });

    expect(moved).toEqual({
      commandId: 'record.open',
      args: { record: { spoken: 'NW-42' } },
      onlyIf: { index: 0, outcome: 'failed' },
    });
  });

  it('keeps a step that points at the screen, a linked task or a session name', () => {
    expect(retarget({ commandId: 'task.open', name: 'task', spoken: 'this task' }).commandId).toBe(
      'task.open',
    );
    expect(retarget({ commandId: 'task.open', name: 'task', spoken: 'HAR-42' }).commandId).toBe(
      'task.open',
    );
    expect(
      retarget({ commandId: 'session.open', name: 'session', spoken: 'webhooks' }).commandId,
    ).toBe('session.open');
  });

  it('opens the session whose title holds a word that only looks like an issue key', () => {
    const exportsRead = aSession({ goal: 'Read UTF-8 and ISO-8859 exports' });
    store.setState({ sessions: [S, exportsRead] });
    const spoken = 'Read UTF-8 and ISO-8859 exports';

    expect(retarget({ commandId: 'session.open', name: 'session', spoken }).commandId).toBe(
      'session.open',
    );
    expect(
      retarget({ commandId: 'session.open', name: 'session', spoken: 'har-42' }).commandId,
    ).toBe('record.openSession');
  });
});
