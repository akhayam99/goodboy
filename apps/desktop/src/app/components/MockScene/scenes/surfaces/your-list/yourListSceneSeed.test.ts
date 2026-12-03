// @vitest-environment happy-dom
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { STORE_IMPORT_TIMEOUT_MS } from '../../../../../../store/storyHarness';
import { brandId, type ReminderEntry, type ReminderId, type WorkspaceId } from '@goodboy/types';
import { clearSceneInvoke, sceneInvoke } from '../../../../../../test/sceneInvoke';
import {
  yourListSectionsOf,
  type YourListSectionId,
} from '../../../../../../features/capture/yourListSectionsOf';

const ZONES = ['UTC', 'Pacific/Auckland'] as const;
const CLOCKS = [
  { label: '23:50', hour: 23, minute: 50 },
  { label: '00:10', hour: 0, minute: 10 },
] as const;
const ORIGINAL_ZONE = process.env.TZ;

type RowReadParams = {
  readonly row: unknown;
  readonly key: string;
};

const fieldOf = ({ row, key }: RowReadParams): unknown => Reflect.get(Object(row), key);

const numberOrNull = ({ row, key }: RowReadParams): number | null => {
  const value = fieldOf({ row, key });
  return typeof value === 'number' ? value : null;
};

const entryOf = (row: unknown): ReminderEntry => {
  const kind = fieldOf({ row, key: 'kind' });
  return {
    id: brandId<ReminderId>({ value: String(fieldOf({ row, key: 'id' })) }),
    workspaceId: brandId<WorkspaceId>({ value: String(fieldOf({ row, key: 'workspace_id' })) }),
    kind: kind === 'reminder' || kind === 'note' ? kind : 'todo',
    text: String(fieldOf({ row, key: 'text' })),
    body: '',
    trigger: 'none',
    dueAt: numberOrNull({ row, key: 'due_at' }),
    offsetMs: null,
    target: null,
    meetingId: null,
    repoPath: null,
    snoozedUntil: numberOrNull({ row, key: 'snoozed_until' }),
    doneAt: numberOrNull({ row, key: 'done_at' }),
    createdAt: numberOrNull({ row, key: 'created_at' }) ?? 0,
  };
};

type LoadParams = {
  readonly zone: string;
  readonly hour: number;
  readonly minute: number;
};

const sectionsAt = async ({ zone, hour, minute }: LoadParams) => {
  process.env.TZ = zone;
  const now = new Date(2026, 10, 27, hour, minute, 0).getTime();
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(now);
  vi.resetModules();
  const { installYourListScene } = await import('./yourListSceneSeed');
  installYourListScene();
  const rows = await sceneInvoke({
    command: 'db_select',
    args: { sql: 'SELECT * FROM reminders' },
  });
  const entries = Array.isArray(rows) ? rows.map(entryOf) : [];
  return yourListSectionsOf({ entries, now });
};

const sectionOfId = (sections: Awaited<ReturnType<typeof sectionsAt>>) => {
  const map = new Map<string, YourListSectionId>();
  for (const section of sections) {
    for (const line of section.entries) {
      map.set(line.id, section.id);
    }
  }
  return map;
};

describe('the Your list scene seed', () => {
  beforeAll(async () => {
    await import('./yourListSceneSeed');
  }, STORE_IMPORT_TIMEOUT_MS);

  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    clearSceneInvoke();
    vi.useRealTimers();
  });

  afterAll(() => {
    if (ORIGINAL_ZONE === undefined) {
      delete process.env.TZ;
      return;
    }
    process.env.TZ = ORIGINAL_ZONE;
  });

  for (const zone of ZONES) {
    for (const { label, hour, minute } of CLOCKS) {
      it(`keeps Today, Later, Notes and Done where they belong at ${label} in ${zone}`, async () => {
        const sections = await sectionsAt({ zone, hour, minute });
        const placed = sectionOfId(sections);

        expect(placed.get('scene-list-todo')).toBe('today');
        expect(placed.get('scene-list-reminder')).toBe('today');
        expect(placed.get('scene-list-later')).toBe('later');
        expect(placed.get('scene-list-note')).toBe('notes');
        expect(placed.get('scene-list-done')).toBe('done');
      });
    }
  }
});
