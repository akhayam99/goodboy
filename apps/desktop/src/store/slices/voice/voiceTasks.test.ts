vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock());
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);

import { brandId, type IsoDateTime, type SessionId, type WorkspaceId } from '@goodboy/types';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveSpokenArgs } from '../../../features/commands/resolve/resolveSpokenArgs';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import { indexedRecordOf } from '../../../features/inbox/indexedRecordOf';
import { openFocusRef } from '../../../features/voice/openFocusRef';
import { refRowOf } from '../../../features/voice/refRowOf';
import { aSentryIssue } from '../../../features/voice/tasks/testing/aSentryIssue';
import { trackerBindingsOf } from '../../../features/voice/tasks/testing/trackerBindingsOf';
import { trackerRecordOf } from '../../../features/voice/tasks/testing/trackerRecordOf';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  northwindFixture,
  resetStoryStore,
  scriptedVoiceModel,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../storyHarness';

type CallParams = {
  readonly tool: string;
  readonly args?: { readonly [name: string]: unknown };
};

const SENTENCE = 'can you check if Sentry has errors about the new payout card?';
const FOUND = 'sentry:error:9';
const LOOK = {
  tool: 'look.tasks',
  args: { query: 'the new payout card', tracker: 'Sentry' },
};

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;
let kit: ReturnType<typeof voiceTestKit>;
let model: ReturnType<typeof scriptedVoiceModel>;

const round = (call: CallParams): string =>
  JSON.stringify({ calls: [{ tool: call.tool, args: call.args ?? {} }] });

const say = (text: string) =>
  store.getState().submitUtterance({
    text,
    language: 'en',
    source: 'typed',
    ports: { ...kit.ports, commands: commandMap, resolveArgs: resolveSpokenArgs },
  });

const answerAbout = (userMessage: string): string => {
  const handle = /"task":"(t\d+)"/u.exec(userMessage)?.[1] ?? 'none';
  return round({ tool: 'say', args: { text: 'One error fits.', target: { handle } } });
};

const answerAboutTwo = (userMessage: string): string => {
  const [target, target2] = [...userMessage.matchAll(/"task":"(t\d+)"/gu)].map(
    ([, handle = 'none']) => ({ handle }),
  );
  return round({ tool: 'say', args: { text: 'Two errors fit.', target, target2 } });
};

const step = () => store.getState().voicePlan?.steps[0];

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
  await import('./runVoiceLoop');
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  const fx = northwindFixture();
  model = scriptedVoiceModel();
  stubStoryInvoke({
    summarize_session: model.summarize,
    summarize_cancel: null,
    sentry_fetch_issues: {
      issues: [aSentryIssue({ id: '9', title: 'Total is undefined', culprit: 'PayoutCard' })],
      next_cursor: null,
    },
  });
  store.setState({
    ...fx.state,
    currentWorkspaceId: fx.workspace.id,
    projectSentryLinks: { [fx.workspace.id]: [] },
    workspaceIntegrations: {
      [fx.workspace.id]: trackerBindingsOf({ workspaceId: fx.workspace.id }),
    },
    githubStatus: { mode: 'absent', available: false },
  });
  kit = voiceTestKit({ store });
});

const askAboutTheCard = async (): Promise<void> => {
  model.say({ text: round(LOOK) });
  model.say({ text: answerAbout });
  await say(SENTENCE);
};

describe('a question about the errors', () => {
  it('is answered with a row that opens the error it found at the host', async () => {
    await askAboutTheCard();

    const state = store.getState();
    const refs = state.voiceLoop?.items.flatMap((item) =>
      item.kind === 'answer' ? item.refs : [],
    );
    expect(refs).toEqual([{ kind: 'task', id: FOUND, label: 'Total is undefined' }]);
    const [ref] = refs ?? [];
    if (ref === undefined) {
      throw new Error('no row under the answer');
    }
    expect(refRowOf({ ref, state, now: Date.now() }).word).toBe('Unresolved');

    openFocusRef({ ref });

    expect(store.getState().appStudio).toMatchObject({
      kind: 'inbox',
      focus: { recordKey: FOUND },
    });
  });

  it('reads the text of an error as text of others', async () => {
    await askAboutTheCard();

    const prompt = model.prompts[1]?.userMessage ?? '';
    expect(prompt).toMatch(/```text\n[^\n]*Total is undefined/u);
  });

  it('hides a key of the title in the prompt and in the talk it keeps', async () => {
    const key = `ghp_${'a1B2'.repeat(9)}`;
    stubStoryInvoke({
      summarize_session: model.summarize,
      summarize_cancel: null,
      sentry_fetch_issues: {
        issues: [aSentryIssue({ id: '9', title: `Card got ${key}`, culprit: 'PayoutCard' })],
        next_cursor: null,
      },
    });

    await askAboutTheCard();
    model.say({ text: round({ tool: 'record.launch', args: { record: { spoken: 'this one' } } }) });
    await say('start from this one');

    const { voiceLoop, voiceThread, voicePlan } = store.getState();
    expect(model.prompts[1]?.userMessage).toContain('Card got [secret]');
    expect(step()?.commandId).toBe('record.launch');
    expect(JSON.stringify([model.prompts, voiceLoop, voiceThread, voicePlan])).not.toContain(
      'ghp_',
    );
  });

  it('opens the row in the workspace of the person when another one holds the same key', async () => {
    await askAboutTheCard();
    const other = brandId<WorkspaceId>({ value: 'ws-cascadia' });
    const here = store.getState().currentWorkspaceId;
    const record = trackerRecordOf({ sentry: aSentryIssue({ id: '9', title: 'Of Cascadia' }) });
    store.setState((state) => ({
      inboxRecordIndex: { [other]: [record], ...state.inboxRecordIndex },
    }));

    expect(indexedRecordOf({ state: store.getState(), recordKey: FOUND })).toMatchObject({
      workspaceId: here,
      record: { title: 'Total is undefined' },
    });
  });

  it('says the state the host gave last, not the older one of the list', async () => {
    await askAboutTheCard();
    const old = trackerRecordOf({
      sentry: aSentryIssue({
        id: '9',
        title: 'Total is undefined',
        status: 'resolved',
        lastSeen: '2026-12-01T09:00:00.000Z',
      }),
    });
    const here = store.getState().currentWorkspaceId;
    if (here === null) {
      throw new Error('no workspace is open');
    }
    store.setState({
      trackerSources: { [here]: { sentry: { fetchedAt: 1, records: [old] } } },
    });

    const row = refRowOf({
      ref: { kind: 'task', id: FOUND, label: 'Total is undefined' },
      state: store.getState(),
      now: Date.now(),
    });

    expect(row.word).toBe('Unresolved');
  });

  it.each(['this one', 'that error', "quell'errore"])('starts from "%s"', async (spoken) => {
    await askAboutTheCard();
    model.say({ text: round({ tool: 'record.launch', args: { record: { spoken } } }) });

    await say('start from this one');

    expect(step()).toMatchObject({ commandId: 'record.launch', resolved: { record: FOUND } });
  });

  it.each([
    ['the second one', 'sentry:error:10'],
    ['il primo', FOUND],
  ])('starts from "%s" of the rows under the answer', async (spoken, record) => {
    stubStoryInvoke({
      summarize_session: model.summarize,
      summarize_cancel: null,
      sentry_fetch_issues: {
        issues: [
          aSentryIssue({ id: '9', title: 'Total is undefined', culprit: 'PayoutCard' }),
          aSentryIssue({ id: '10', title: 'Amount is undefined', culprit: 'PayoutCard' }),
        ],
        next_cursor: null,
      },
    });
    model.say({ text: round(LOOK) });
    model.say({ text: answerAboutTwo });
    await say(SENTENCE);
    model.say({ text: round({ tool: 'record.launch', args: { record: { spoken } } }) });

    await say('start from that one of the list');

    expect(step()).toMatchObject({ commandId: 'record.launch', resolved: { record } });
  });

  it('opens it when the model names the task of a session instead', async () => {
    await askAboutTheCard();
    model.say({ text: round({ tool: 'task.open', args: { task: { spoken: 'this one' } } }) });

    await say('open it please, that error');

    expect(step()).toMatchObject({ commandId: 'record.open', resolved: { record: FOUND } });
  });

  it('asks a yes for a change that comes after the text of an error', async () => {
    model.say({ text: round(LOOK) });
    model.say({ text: round({ tool: 'theme.set', args: { theme: 'dark' } }) });

    await say(SENTENCE);

    expect(step()?.commandId).toBe('theme.set');
    expect(step()?.pending?.kind).toBe('confirm');
  });

  it.each([
    ['this task', 'task.open'],
    ['this one', 'record.open'],
  ])('opens "%s" in a session with its own task as %s', async (spoken, commandId) => {
    await askAboutTheCard();
    const sessionId = store.getState().sessions[0]?.id ?? brandId<SessionId>({ value: 'none' });
    store.setState({
      currentSessionId: sessionId,
      sessionExternalTasks: {
        [sessionId]: [
          {
            sessionId,
            provider: 'linear',
            externalId: 'lin-1',
            identifier: 'NW-1',
            title: 'Round the totals',
            url: 'https://example.com/northwind/issue/NW-1',
            createdAt: brandId<IsoDateTime>({ value: '2026-12-15T09:00:00.000Z' }),
          },
        ],
      },
    });
    model.say({ text: round({ tool: 'task.open', args: { task: { spoken } } }) });

    await say('open that thing for me please');

    expect(step()?.commandId).toBe(commandId);
  });
});
