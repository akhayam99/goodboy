vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextWorkspaceId } from '@goodboy/types/testing';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../store/storyHarness';
import type { LookSource } from '../work/threadLookTypes';
import { readTaskOf } from './readTaskOf';
import { aReadIssue } from './testing/aReadIssue';

const workspaceId = nextWorkspaceId();
const urlOf = (key: string): string => `https://linear.app/harborline/issue/${key}`;

const readOf = (key: string, read: LookSource['read'] = 'whole'): LookSource => ({
  key: `task:${key}`,
  label: key,
  read,
  place: { kind: 'task', recordKey: `linear:${key}`, url: urlOf(key) },
  replaces: [],
});

const keyOf = (text: string, sources: ReadonlyArray<LookSource>): string | null =>
  readTaskOf({ workspaceId, messages: [{ text }], sources })?.key ?? null;

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    inboxRecordIndex: {
      [workspaceId]: [
        aReadIssue({ key: 'LED-12' }),
        aReadIssue({ key: 'LED-13' }),
        aReadIssue({ key: 'LED-99', kind: 'error' }),
      ],
    },
  });
});

describe('the task a look read and the thread names', () => {
  it.each([['Is it led-12?'], [`See ${urlOf('LED-12')} please`]])('is found in "%s"', (text) => {
    expect(keyOf(text, [readOf('LED-12')])).toBe('LED-12');
  });

  it.each([
    ['The refund loses a cent', 'a task with the same words', [readOf('LED-12')]],
    ['See LED-120 and ALED-12', 'another key', [readOf('LED-12')]],
    ['See LED-12', 'a task that was not read', [readOf('LED-12', 'none')]],
    ['See LED-12', 'a task that is not held', [readOf('LED-77')]],
    ['See LED-99', 'an error', [readOf('LED-99')]],
    ['See LED-12 and LED-13', 'two of them', [readOf('LED-12'), readOf('LED-13')]],
  ])('is none in "%s" for %s', (text, _why, sources) => {
    expect(keyOf(text, sources)).toBeNull();
  });
});
