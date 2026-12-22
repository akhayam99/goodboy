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
import { brandId, type ArtifactId, type SessionId } from '@goodboy/types';
import type { TerminalTab, TerminalTabId } from '../../../shared/types/terminal';
import { terminalOwnerKey } from '../../../store/slices/terminal/terminalOwner';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  northwindFixture,
  resetStoryStore,
  type StoryStore,
} from '../../../store/storyHarness';
import { aPlan, aStoredPlan } from '../../../test/planFixtures';
import type { ArgKind } from '../argKind';
import type { RawArg } from '../rawArgs';
import { resolveSpokenArgs } from './resolveSpokenArgs';

type Ask = {
  readonly kind: ArgKind;
  readonly raw: RawArg;
  readonly screen: SessionId;
};

let store: StoryStore;
let fx: ReturnType<typeof northwindFixture>;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  fx = northwindFixture();
  store.setState(fx.state);
});

const valueOf = async ({ kind, raw, screen }: Ask): Promise<unknown> => {
  const result = await resolveSpokenArgs({
    schema: { target: { kind } },
    raw: { target: raw },
    picked: {},
    outcomes: [],
    screen: { sessionId: screen },
    risk: 'act',
    state: store.getState(),
  });
  return result.kind === 'resolved' ? result.args['target'] : result.kind;
};

type TabParams = {
  readonly id: string;
  readonly title: string;
  readonly sessionId: SessionId;
};

const tabOf = ({ id, title, sessionId }: TabParams): TerminalTab => ({
  id: brandId<TerminalTabId>({ value: id }),
  owner: { kind: 'session', sessionId },
  title,
  cwd: '/tmp/payments-api',
  status: 'running',
  createdAt: 1,
});

const seedTabs = ({ tabs }: { readonly tabs: ReadonlyArray<TerminalTab> }): void => {
  store.setState({
    terminalTabs: { [terminalOwnerKey({ owner: { kind: 'session', sessionId: fx.s2.id } })]: tabs },
  });
};

describe('a spoken kind noun next to the name', () => {
  it('finds the terminal tab called lint when the words are "terminale lint"', async () => {
    seedTabs({ tabs: [tabOf({ id: 'tab-lint', title: 'lint', sessionId: fx.s2.id })] });

    expect(
      await valueOf({ kind: 'terminalTab', raw: { spoken: 'terminale lint' }, screen: fx.s2.id }),
    ).toBe('tab-lint');
  });

  it('finds the right tab among several when the noun leads', async () => {
    seedTabs({
      tabs: [
        tabOf({ id: 'tab-lint', title: 'lint', sessionId: fx.s2.id }),
        tabOf({ id: 'tab-dev', title: 'dev server', sessionId: fx.s2.id }),
      ],
    });

    expect(
      await valueOf({
        kind: 'terminalTab',
        raw: { spoken: 'the terminal lint' },
        screen: fx.s2.id,
      }),
    ).toBe('tab-lint');
  });

  it('keeps a noun that is part of a real name', async () => {
    seedTabs({
      tabs: [
        tabOf({ id: 'tab-terminal', title: 'terminal logs', sessionId: fx.s2.id }),
        tabOf({ id: 'tab-dev', title: 'dev server', sessionId: fx.s2.id }),
      ],
    });

    expect(
      await valueOf({ kind: 'terminalTab', raw: { spoken: 'terminal logs' }, screen: fx.s2.id }),
    ).toBe('tab-terminal');
  });

  it('picks the one live tab when only the noun was said', async () => {
    seedTabs({ tabs: [tabOf({ id: 'tab-lint', title: 'lint', sessionId: fx.s2.id })] });

    expect(
      await valueOf({ kind: 'terminalTab', raw: { spoken: 'il terminale' }, screen: fx.s2.id }),
    ).toBe('tab-lint');
  });

  it('asks which tab when only the noun was said and two are live', async () => {
    seedTabs({
      tabs: [
        tabOf({ id: 'tab-lint', title: 'lint', sessionId: fx.s2.id }),
        tabOf({ id: 'tab-dev', title: 'dev server', sessionId: fx.s2.id }),
      ],
    });

    expect(
      await valueOf({ kind: 'terminalTab', raw: { spoken: 'il terminale' }, screen: fx.s2.id }),
    ).toBe('clarify');
  });
});

describe('"questo piano" points at the plan of the session on screen', () => {
  const planOf = ({ id, sessionId }: { readonly id: string; readonly sessionId: SessionId }) =>
    aPlan({
      id: brandId<ArtifactId>({ value: id }),
      sessionId,
      title: 'Retry-safe webhook credits',
    });

  it('resolves the only plan of the screen session', async () => {
    const mine = planOf({ id: 'plan-mine', sessionId: fx.s2.id });
    const other = planOf({ id: 'plan-other', sessionId: fx.s1.id });
    store.setState({
      sessionArtifacts: {
        [fx.s2.id]: [aStoredPlan({}, mine)],
        [fx.s1.id]: [aStoredPlan({}, other)],
      },
    });

    expect(
      await valueOf({ kind: 'artifact', raw: { spoken: 'questo piano' }, screen: fx.s2.id }),
    ).toBe('plan-mine');
  });

  it('asks which one when the screen session holds two plans', async () => {
    store.setState({
      sessionArtifacts: {
        [fx.s2.id]: [
          aStoredPlan({}, planOf({ id: 'plan-a', sessionId: fx.s2.id })),
          aStoredPlan({}, planOf({ id: 'plan-b', sessionId: fx.s2.id })),
        ],
      },
    });

    expect(
      await valueOf({ kind: 'artifact', raw: { spoken: 'questo piano' }, screen: fx.s2.id }),
    ).toBe('clarify');
  });
});
