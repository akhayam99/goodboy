// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { WorkspaceId } from '@goodboy/types';

const h = vi.hoisted(() => ({ settings: new Map<string, string>() }));

vi.mock('@goodboy/db', async () =>
  (await import('../../test/dbMock')).createDbMock({
    setSetting: vi.fn(async (_db: unknown, key: string, value: string) => {
      h.settings.set(key, value);
    }),
    deleteSetting: vi.fn(async (_db: unknown, key: string) => {
      h.settings.delete(key);
    }),
    listSettingsWithPrefix: vi.fn(async (_db: unknown, prefix: string) =>
      [...h.settings.entries()]
        .filter(([key]) => key.startsWith(prefix))
        .map(([key, value]) => ({ key, value })),
    ),
  }),
);
vi.mock('../../shared/lib/db', () => ({ tauriDatabase: {} }));

import type { StudioPlace } from '../../store/slices/navigation/studio';
import { withoutRemovedPages } from '../../store/slices/navigation/withoutRemovedPages';
import { listWindowLayouts, parseLocation, saveWindowLayout } from './windowLayout';

const WS = 'ws-harborline' as WorkspaceId;
const DAY_MS = 24 * 60 * 60 * 1000;
const BOARD = {
  workspaceId: WS,
  place: { at: 'board' as const },
  studio: null,
  focus: { drawer: null, scroll: {} },
};

beforeEach(() => {
  h.settings.clear();
});

describe('windowLayout', () => {
  it('keeps the readable parts of a focus and drops the selection and reveals older builds stored', () => {
    expect(
      parseLocation({
        value: {
          place: { at: 'board' },
          studio: null,
          focus: { scroll: { queue: 12, bad: 'x' }, selection: { thread: 't1' }, revealed: [3] },
        },
      }),
    ).toEqual({
      workspaceId: null,
      place: { at: 'board' },
      studio: null,
      focus: { drawer: null, scroll: { queue: 12 } },
    });
    expect(parseLocation({ value: { place: { at: 'session' } } })).toBeNull();
  });

  it('reads a home place a later build stored', () => {
    expect(parseLocation({ value: { place: { at: 'home' }, studio: null } })?.place).toEqual({
      at: 'home',
    });
  });

  it('restores a saved session place without the session studio older builds stored', () => {
    const location = parseLocation({
      value: {
        place: {
          at: 'session',
          sessionId: 'session-payout',
          view: { lens: 'workflows', agentId: null, studio: { kind: 'workflow' }, target: null },
        },
        studio: null,
      },
    });

    expect(location?.place).toEqual({
      at: 'session',
      sessionId: 'session-payout',
      view: { lens: 'workflows', agentId: null, target: null },
    });
    expect(
      parseLocation({ value: { place: { at: 'session', sessionId: 's', view: 4 } } }),
    ).toBeNull();
  });

  it('lists the windows saved in the last month', async () => {
    const nowMs = Date.now();
    await saveWindowLayout({ label: 'main', workspaceId: WS, location: BOARD, at: nowMs });
    await saveWindowLayout({
      label: 'win-old',
      workspaceId: WS,
      location: BOARD,
      at: nowMs - 40 * DAY_MS,
    });
    h.settings.set('window.layout.win-broken', '{');

    const { layouts, unreadLabels } = await listWindowLayouts({ nowMs });

    expect(layouts.map((layout) => layout.label)).toEqual(['main']);
    expect(unreadLabels).toEqual(['win-broken']);
    expect(layouts[0]?.location).toEqual(BOARD);
  });

  it.each<StudioPlace>([
    { kind: 'connections', focus: { kind: 'provider', provider: 'codex' } },
    { kind: 'connections', focus: { kind: 'tool', tool: 'linear' } },
    { kind: 'connections', focus: null },
  ])(
    'saves the connections page as the settings page the previous release reads and reopens it',
    async (studio) => {
      const nowMs = Date.now();
      await saveWindowLayout({
        label: 'main',
        workspaceId: WS,
        location: { ...BOARD, studio },
        at: nowMs,
      });

      const saved: unknown = JSON.parse(h.settings.get('window.layout.main') ?? 'null');
      const { layouts } = await listWindowLayouts({ nowMs });
      const location = layouts[0]?.location ?? null;

      expect(saved).toMatchObject({ location: { studio: { kind: 'settings' } } });
      expect(location === null ? null : withoutRemovedPages({ location }).studio).toEqual(studio);
    },
  );
});
