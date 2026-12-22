// @vitest-environment node
import { aSession, aWorkspace } from '@goodboy/types/testing';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../store/storyHarness';
import { linearTaskOf } from '../../test/storyHarness/linearTaskOf';
import { snapNamesOf } from './snapNamesOf';
import { snapTargetsOf } from './snapTargetsOf';

const WORKSPACE = aWorkspace({ name: 'Northwind' });
const OTHER = aWorkspace({ name: 'Cascadia' });
const SESSION_TITLE = 'Retry webhooks without double credit';
const TASK_TITLE = 'Export settlement report as csv';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  useAppStore.setState({
    currentWorkspaceId: WORKSPACE.id,
    projects: [],
    sessionPhaseRuns: {},
    sessions: [
      aSession({ goal: SESSION_TITLE, workspaceId: WORKSPACE.id }),
      aSession({ goal: 'Archive Cascadia invoices', workspaceId: OTHER.id }),
    ],
    trackerSources: {
      [WORKSPACE.id]: {
        linear: {
          fetchedAt: 1,
          records: [
            linearTaskOf({
              id: 'task-1',
              identifier: 'NW-7',
              title: TASK_TITLE,
              updatedAt: '2026-12-20T10:00:00.000Z',
            }),
          ],
        },
      },
    },
  });
});

describe('snapTargetsOf', () => {
  it('offers the session titles and the open task titles of the current workspace', () => {
    const names = snapTargetsOf({ state: useAppStore.getState() });

    expect(names).toContain(SESSION_TITLE);
    expect(names).toContain(TASK_TITLE);
    expect(names).not.toContain('Archive Cascadia invoices');
  });

  it('snaps a session title heard one letter off', () => {
    const names = snapTargetsOf({ state: useAppStore.getState() });

    expect(snapNamesOf({ text: 'mark Retry webhook without double credit', names })).toBe(
      `mark ${SESSION_TITLE}`,
    );
  });
});
