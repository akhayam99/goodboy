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

import { beforeAll, describe, expect, it, vi } from 'vitest';
import { DESTINATIONS } from '../../shared/navigation/destinations';
import { SHORTCUT_IDS } from '../../shared/keyboard/registry';
import { STORE_IMPORT_TIMEOUT_MS } from '../../store/storyHarness';
import { lensDestinations } from '../session/lens-destinations';
import { LENS_CHOICES } from './map/sessionLensChoices';
import exclusions from './commandMap.exclusions.json';
import pending from '../../__tests__/regressions/command-map-pending.baseline.json';
import owners from './commandMap.pendingOwners.json';
import type { AnyVoiceCommand } from './voiceCommand';

type ActionLike = {
  readonly id: string;
  readonly group: string;
  readonly shortcut?: string;
};

type KindLike = {
  readonly noun: string;
  readonly actions: ReadonlyArray<ActionLike>;
  readonly adapted?: unknown;
};

const ALLOWED_REASONS: ReadonlyArray<string> = [
  'copies text to the clipboard, nothing to say aloud',
  'works on a multi-selection, nothing to say aloud',
  'is a drag, nothing to say aloud',
  'starts the voice itself, nothing to say aloud',
  'moves keyboard focus, nothing to say aloud',
  'acts on a selection inside an open view; say the command that opens it and use the keys there',
];

const WAVES: ReadonlyArray<string> = ['U10', 'U11'];

const WAVE_ONE_PREFIXES: ReadonlyArray<string> = [
  'action:question.',
  'action:agent.',
  'action:workspace.',
  'shortcut:workspace.',
  'shortcut:nav.',
  'shortcut:help.',
  'shortcut:innerColumn.',
  'shortcut:panel.',
  'shortcut:stage.',
  'shortcut:find.',
  'shortcut:list.search',
  'shortcut:lens.',
  'menu:menu.resetPanels',
  'action:session.ask',
  'action:session.spend',
  'action:session.writeFromWork',
];

const COVERED_PREFIXES: ReadonlyArray<string> = ['opens a form, covered by ', 'covered by '];

type ReasonParams = {
  readonly reason: string;
};

type Sources = {
  readonly keys: ReadonlySet<string>;
  readonly actions: ReadonlyMap<string, ActionLike>;
  readonly menuIds: ReadonlyArray<string>;
  readonly adaptedNouns: ReadonlyArray<string>;
};

type PrefixParams = {
  readonly prefix: string;
};

type Mapped = {
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly sources: Sources;
  readonly openable: ReadonlyArray<string>;
};

let sources: Sources;
let mapped: ReadonlySet<string>;
let commandIds: ReadonlySet<string>;

const kindModules = import.meta.glob<Record<string, unknown>>(
  ['../actions/kinds/*.ts', '!../actions/kinds/*.test.ts'],
  { eager: true },
);

const sourcesOf = async (): Promise<Sources> => {
  const kinds = Object.values(kindModules).flatMap((exported) =>
    Object.values(exported).filter(
      (value): value is KindLike =>
        typeof value === 'object' &&
        value !== null &&
        'actions' in value &&
        'noun' in value &&
        typeof value.noun === 'string' &&
        Array.isArray(value.actions),
    ),
  );
  const actions = new Map<string, ActionLike>();
  for (const kind of kinds) {
    for (const action of kind.actions) {
      actions.set(action.id, action);
    }
  }
  const { MENU_ACTIONS } = await import('../../app/hooks/useMenuCommands/menuActions');
  const menuIds = [
    ...new Set([
      ...Object.keys(MENU_ACTIONS),
      ...DESTINATIONS.flatMap(({ menuId }) => (menuId === undefined ? [] : [menuId])),
    ]),
  ];
  const adaptedNouns = kinds
    .filter((kind) => typeof kind.adapted === 'function')
    .map((kind) => kind.noun);
  const keys = new Set([
    ...[...actions.keys()].map((id) => `action:${id}`),
    ...adaptedNouns.map((noun) => `adapted:${noun}`),
    ...DESTINATIONS.map(({ id }) => `destination:${id}`),
    ...menuIds.map((id) => `menu:${id}`),
    ...SHORTCUT_IDS.map((id) => `shortcut:${id}`),
  ]);
  return { keys, actions, menuIds, adaptedNouns };
};

const mappedKeysOf = ({ commands, sources: found, openable }: Mapped): ReadonlySet<string> => {
  const commandIds = new Set(commands.map((command) => command.id));
  const hasPlaceOpen = commandIds.has('place.open');
  const coveredDestinations = DESTINATIONS.filter(
    ({ id }) => hasPlaceOpen && openable.includes(id),
  );
  const coveredActions = [...found.actions.values()].filter(({ id }) => commandIds.has(id));
  const shortcuts = new Set([
    ...coveredActions.flatMap(({ shortcut }) => (shortcut === undefined ? [] : [shortcut])),
    ...coveredDestinations.flatMap(({ shortcutId }) =>
      shortcutId === undefined ? [] : [shortcutId],
    ),
    ...SHORTCUT_IDS.filter((id) => commandIds.has(id)),
  ]);
  return new Set([
    ...coveredActions.map(({ id }) => `action:${id}`),
    ...found.adaptedNouns
      .filter((noun) => commandIds.has(`${noun}.adapted`))
      .map((noun) => `adapted:${noun}`),
    ...coveredDestinations.map(({ id }) => `destination:${id}`),
    ...coveredDestinations.flatMap(({ menuId }) =>
      menuId === undefined ? [] : [`menu:${menuId}`],
    ),
    ...found.menuIds.filter((id) => commandIds.has(id)).map((id) => `menu:${id}`),
    ...[...shortcuts].map((id) => `shortcut:${id}`),
  ]);
};

beforeAll(async () => {
  sources = await sourcesOf();
  const { COMMAND_MAP } = await import('./map/commandMap');
  const { OPENABLE_PLACE_IDS } = await import('./map/openablePlaceIds');
  mapped = mappedKeysOf({ commands: COMMAND_MAP, sources, openable: OPENABLE_PLACE_IDS });
  commandIds = new Set(COMMAND_MAP.map((command) => command.id));
}, STORE_IMPORT_TIMEOUT_MS);

const excludedKeys = Object.keys(exclusions);
const pendingKeys = Object.keys(pending);

describe('the command map covers every source of an action', () => {
  it('reads each source, so an empty sweep cannot pass', () => {
    const count = ({ prefix }: PrefixParams): number =>
      [...sources.keys].filter((key) => key.startsWith(prefix)).length;

    expect(count({ prefix: 'action:' })).toBeGreaterThan(200);
    expect(sources.keys.has('adapted:record')).toBe(true);
    expect(sources.keys.has('adapted:suggestion')).toBe(true);
    expect(sources.keys.has('adapted:card')).toBe(true);
    expect(count({ prefix: 'destination:' })).toBeGreaterThan(8);
    expect(count({ prefix: 'menu:' })).toBeGreaterThan(8);
    expect(count({ prefix: 'shortcut:' })).toBeGreaterThan(40);
    expect(mapped.has('action:session.archive')).toBe(true);
    expect(mapped.has('destination:board')).toBe(true);
    expect(mapped.has('menu:menu.tasks')).toBe(true);
    expect(mapped.has('action:session.rename')).toBe(true);
    expect(mapped.has('action:pullRequest.merge')).toBe(false);
  });

  it('has every action, destination, menu id and shortcut in the map, the exclusions or PENDING', () => {
    const unclassified = [...sources.keys].filter(
      (key) => !mapped.has(key) && !excludedKeys.includes(key) && !pendingKeys.includes(key),
    );

    expect(unclassified).toEqual([]);
  });

  it('keeps a reason from the fixed list for each exclusion and no exclusion for a key that is gone or mapped', () => {
    const coveredBy = ({ reason }: ReasonParams): string | null => {
      const prefix = COVERED_PREFIXES.find((candidate) => reason.startsWith(candidate));
      return prefix === undefined ? null : reason.slice(prefix.length);
    };
    const reasons = Object.entries(exclusions).filter(([, reason]) => {
      if (typeof reason !== 'string') {
        return true;
      }
      if (ALLOWED_REASONS.includes(reason)) {
        return false;
      }
      const command = coveredBy({ reason });
      return command === null || !commandIds.has(command);
    });

    expect(reasons).toEqual([]);
    expect(excludedKeys.filter((key) => !sources.keys.has(key))).toEqual([]);
    expect(excludedKeys.filter((key) => mapped.has(key))).toEqual([]);
  });

  it('backs every "covered by session.lens" shortcut with a lens choice that opens the same place', () => {
    const destinations = lensDestinations({
      isBranchless: false,
      connectedTools: { linear: true, gitlab: true, jira: true, slack: true },
    });
    const unbacked = Object.entries(exclusions)
      .filter(
        ([key, reason]) => reason === 'covered by session.lens' && key.startsWith('shortcut:'),
      )
      .map(([key]) => key)
      .filter((key) => {
        const destination = destinations.find(
          (candidate) => `shortcut:${candidate.shortcut ?? ''}` === key,
        );
        if (destination === undefined) {
          return true;
        }
        return !LENS_CHOICES.some((choice) =>
          destination.pane === undefined
            ? choice.pane === null && choice.lens === destination.lens
            : choice.pane === destination.pane,
        );
      });

    expect(unbacked).toEqual([]);
  });

  it('names the wave that owns every PENDING key and keeps none of an area this wave closed', () => {
    const owned: Readonly<Record<string, string>> = owners;
    expect(pendingKeys.filter((key) => !WAVES.includes(owned[key] ?? ''))).toEqual([]);
    expect(Object.keys(owned).filter((key) => !pendingKeys.includes(key))).toEqual([]);
    expect(
      pendingKeys.filter((key) => WAVE_ONE_PREFIXES.some((prefix) => key.startsWith(prefix))),
    ).toEqual([]);
  });

  it('lets PENDING only shrink: no stale key, no mapped key, no excluded key', () => {
    expect(pendingKeys.filter((key) => !sources.keys.has(key))).toEqual([]);
    expect(pendingKeys.filter((key) => mapped.has(key))).toEqual([]);
    expect(pendingKeys.filter((key) => excludedKeys.includes(key))).toEqual([]);
  });
});
