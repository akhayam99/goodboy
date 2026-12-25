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

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import { resolveSpokenArgs } from '../../../features/commands/resolve/resolveSpokenArgs';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import { commandFromStoreWrite } from '../../../features/commands/wrap/commandFromStoreWrite';
import type { TerminalTabId } from '../../../shared/types/terminal';
import { selectGridTool } from '../../../store/slices/drawer/selectGridTool';
import { workspaceBrowserScope } from '../../../store/slices/browser/workspaceBrowserScope';
import {
  STORE_IMPORT_TIMEOUT_MS,
  browserTabHandlersOf,
  importStore,
  isoAt,
  northwindFixture,
  resetStoryStore,
  scriptedVoiceModel,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';

type Expected =
  | 'runs'
  | 'waits'
  | { readonly site: string }
  | { readonly asks: string }
  | { readonly fails: string }
  | { readonly session: string }
  | { readonly choice: ReadonlyArray<string> };

type Row = {
  readonly id: string;
  readonly lang: string;
  readonly said: string;
  readonly model: unknown;
  readonly waiting?: 'update' | 'send';
  readonly expect: Expected;
};

type ItalianFile = {
  readonly sessions: ReadonlyArray<string>;
  readonly rows: ReadonlyArray<Row>;
};

type RowParams = {
  readonly row: Row;
};

const FILE: ItalianFile = JSON.parse(
  readFileSync(join(import.meta.dirname, 'fixtures', 'voice-italian.json'), 'utf8'),
);

let store: StoryStore;
let commands: ReadonlyArray<AnyVoiceCommand>;
let kit: ReturnType<typeof voiceTestKit>;
let model: ReturnType<typeof scriptedVoiceModel>;
let fx: ReturnType<typeof northwindFixture>;
let opened: ReadonlyArray<string>;

const updateMain = commandFromStoreWrite<Record<never, never>>({
  command: {
    id: 'test.update',
    phrases: { it: ['prova'], en: ['test'] },
    area: 'test',
    page: 'anywhere',
    args: {},
    effect: 'write',
    risk: 'act',
    undo: 'none',
    pre: () => null,
    confirmNow: () => ({ text: 'Update main of ledger-core', verb: 'Update' }),
    describe: () => 'Update main of ledger-core',
    run: async () => {
      kit.log.push('update');
      return { isOk: true, touched: [] };
    },
  },
});

const siteInFront = (): string | null => {
  const state = store.getState();
  const scope = workspaceBrowserScope({ workspaceId: fx.workspace.id });
  const active = state.browserActiveTab[scope] ?? null;
  const tab = (state.browserSessionTabs[scope] ?? []).find((row) => row.id === active);
  return selectGridTool({ state, kind: 'browser' }) === null ? null : (tab?.url ?? null);
};

const observedOf = ({ row }: RowParams): Expected | string => {
  const step = store.getState().voicePlan?.steps.at(-1);
  if (row.waiting !== undefined) {
    return kit.log.length > 0 ? 'runs' : 'waits';
  }
  const site = siteInFront();
  if (site !== null && step?.status === 'done') {
    return { site };
  }
  if (step?.status === 'failed') {
    return { fails: step.reason ?? '' };
  }
  if (step?.pending?.kind === 'confirm') {
    return { asks: step.pending.text };
  }
  if (step?.pending?.kind === 'clarify') {
    return { choice: step.pending.candidates.map((candidate) => candidate.label) };
  }
  const front = store
    .getState()
    .sessions.find((session) => session.id === store.getState().currentSessionId);
  return front === undefined
    ? `nothing on screen, ${opened.length} opened`
    : { session: front.goal };
};

beforeAll(async () => {
  store = await importStore();
  commands = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  model = scriptedVoiceModel();
  const host = browserTabHandlersOf();
  opened = host.opened;
  stubStoryInvoke({
    summarize_session: model.summarize,
    summarize_cancel: null,
    open_url: null,
    ...host.handlers,
  });
  fx = northwindFixture();
  store.setState({
    ...fx.state,
    currentSessionId: null,
    appStudio: null,
    sessions: FILE.sessions.map((goal, index) =>
      aSession({
        workspaceId: fx.workspace.id,
        goal,
        updatedAt: isoAt({ value: `2026-12-0${index + 1}T09:00:00.000Z` }),
      }),
    ),
  });
  const base = voiceTestKit({ store, extra: [...commands, updateMain] });
  kit = { ...base, ports: { ...base.ports, resolveArgs: resolveSpokenArgs } };
});

describe('Italian phrases with English words, and their English twins', () => {
  it('holds forty phrases, half of them Italian with English words', () => {
    expect(FILE.rows.length).toBeGreaterThanOrEqual(40);
    expect(FILE.rows.filter((row) => row.lang === 'it').length).toBeGreaterThanOrEqual(20);
  });

  it.each(FILE.rows)('$id "$said"', async (row) => {
    store.getState().openDrawer({
      kind: 'terminal',
      sessionId: null,
      payload: { terminalId: brandId<TerminalTabId>({ value: 'terminal-open' }) },
    });
    if (row.waiting !== undefined) {
      await store.getState().startPlan({
        utterance: 'test',
        ports: kit.ports,
        steps: [
          row.waiting === 'update'
            ? { commandId: 'test.update', args: {} }
            : { commandId: 'test.send', args: { sessionId: { spoken: 'webhook' } } },
        ],
      });
    }
    model.say({ text: JSON.stringify(row.model) });

    await store.getState().submitUtterance({
      text: row.said,
      language: row.lang,
      source: 'voice',
      ports: kit.ports,
    });

    expect(observedOf({ row })).toEqual(row.expect);
  });
});
