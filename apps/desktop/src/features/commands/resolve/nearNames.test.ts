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
import { aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  isoAt,
  northwindFixture,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import type { CommandRisk } from '../commandRisk';
import type { ResolveResult } from '../resolveArgs';
import { resolveSpokenArgs } from './resolveSpokenArgs';

type AskParams = {
  readonly spoken: string;
  readonly risk?: CommandRisk;
};

type TitleParams = {
  readonly goal: string;
  readonly day: number;
};

let store: StoryStore;
let fx: ReturnType<typeof northwindFixture>;

const titled = ({ goal, day }: TitleParams) =>
  aSession({
    workspaceId: fx.workspace.id,
    goal,
    updatedAt: isoAt({ value: `2026-12-0${day}T09:00:00.000Z` }),
  });

const ask = ({ spoken, risk = 'read' }: AskParams): Promise<ResolveResult> =>
  resolveSpokenArgs({
    schema: { target: { kind: 'session' } },
    raw: { target: { spoken } },
    picked: {},
    outcomes: [],
    screen: { sessionId: null },
    risk,
    state: store.getState(),
  });

const labelsOf = (result: ResolveResult): ReadonlyArray<string> =>
  result.kind === 'clarify' ? result.candidates.map((candidate) => candidate.label) : [];

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  fx = northwindFixture();
  store.setState(fx.state);
});

describe('a session title heard badly', () => {
  const seed = () => {
    const sidebar = titled({ goal: 'Sidebar delle fatture', day: 1 });
    const drawer = titled({ goal: 'Drawer degli ordini', day: 2 });
    const toast = titled({ goal: 'Toast di errore sul login', day: 3 });
    store.setState({ sessions: [sidebar, drawer, toast] });
    return { sidebar, drawer, toast };
  };

  it.each([
    'drover ordini',
    'drauer degli ordini',
    'quella card sul drovar degli ordini',
    'il drawen degli ordini',
  ])('finds the drawer session from "%s"', async (spoken) => {
    const { drawer } = seed();

    expect(await ask({ spoken })).toMatchObject({
      kind: 'resolved',
      args: { target: drawer.id },
    });
  });

  it('finds it for a risky command too, whose card then asks', async () => {
    const { sidebar } = seed();

    expect(await ask({ spoken: 'saidbar delle fatture', risk: 'confirm' })).toMatchObject({
      kind: 'resolved',
      args: { target: sidebar.id },
    });
  });

  it('shows the nearest one as a choice when it is not sure', async () => {
    seed();

    const result = await ask({ spoken: 'il drovar dei pagamenti in sospeso' });

    expect(labelsOf(result)).toEqual(['Drawer degli ordini']);
    expect(result).toMatchObject({
      question: 'No session matches "il drovar dei pagamenti in sospeso". Did you mean this one?',
    });
  });

  it('asks with both names when two are as close', async () => {
    const first = titled({ goal: 'Drawer degli ordini', day: 1 });
    const second = titled({ goal: 'Drawer dei coupon', day: 2 });
    store.setState({ sessions: [first, second] });

    expect(labelsOf(await ask({ spoken: 'drovar in pausa' }))).toEqual([
      'Drawer dei coupon',
      'Drawer degli ordini',
    ]);
  });

  it('still says nothing matches when no word is close', async () => {
    seed();

    expect(await ask({ spoken: 'kubernetes' })).toEqual({
      kind: 'notFound',
      reason: 'No session matches "kubernetes".',
    });
  });
});
