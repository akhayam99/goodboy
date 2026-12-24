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
import {
  brandId,
  type BaseDivergence,
  type OpenQuestion,
  type OpenQuestionId,
} from '@goodboy/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  isoAt,
  northwindFixture,
  resetStoryStore,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../../store/storyHarness';
import type { Answer } from '../answer';
import { resolveSpokenArgs } from '../resolve/resolveSpokenArgs';
import type { AnyVoiceCommand } from '../voiceCommand';
import type { VoicePorts } from '../voicePorts';

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;
let fx: ReturnType<typeof northwindFixture>;
let behindAt: { [projectPath: string]: number };

type DivergenceArgs = {
  readonly projectPath: string;
};

const reportOf = (patch: Partial<BaseDivergence>): BaseDivergence => ({
  state: 'up-to-date',
  base: 'main',
  upstream: 'origin/main',
  ahead: 0,
  behind: 0,
  checkoutBranch: 'main',
  uncommitted: 0,
  message: null,
  ...patch,
});

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('./commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  fx = northwindFixture();
  behindAt = {};
  store.setState(fx.state);
  stubStoryInvoke({
    project_git_status: null,
    repo_identity: null,
    repo_base_divergence: ({ projectPath }: DivergenceArgs) => {
      const behind = behindAt[projectPath] ?? 0;
      return reportOf(behind === 0 ? {} : { state: 'behind', behind });
    },
  });
});

type SayParams = {
  readonly text: string;
};

const say = async ({ text }: SayParams) => {
  const understand = vi.fn(async () => null);
  const ports: VoicePorts = {
    ...voiceTestKit({ store, extra: commandMap }).ports,
    resolveArgs: resolveSpokenArgs,
    understand,
  };
  await store.getState().submitUtterance({ text, language: null, source: 'typed', ports });
  const step = store.getState().voicePlan?.steps[0] ?? null;
  const outcome = step?.outcome ?? null;
  const answer: Answer | null = outcome !== null && outcome.isOk ? (outcome.answer ?? null) : null;
  return { understand, commandId: step?.commandId ?? null, answer };
};

const question = (): OpenQuestion => ({
  id: brandId<OpenQuestionId>({ value: 'question-1' }),
  sessionId: fx.s2.id,
  text: 'Keep the old webhook table or drop it?',
  suggestedAnswers: [],
  isBlocking: true,
  userAnswer: null,
  status: 'open',
  createdAt: isoAt({ value: '2026-12-15T11:30:00.000Z' }),
});

describe('ask.nextMove', () => {
  it.each([
    'cosa faccio adesso',
    'cosa faccio ora',
    'da dove comincio',
    'what should I do now',
    'what do I do next',
  ])('"%s" answers with no model call', async (text) => {
    const { understand, commandId } = await say({ text });

    expect(understand).not.toHaveBeenCalled();
    expect(commandId).toBe('ask.nextMove');
  });

  it('names the session that waits first, and Open goes there', async () => {
    behindAt = { [fx.ledger.rootPath]: 3 };
    store.setState({ sessionOpenQuestions: { [fx.s2.id]: [question()] } });

    const { answer } = await say({ text: 'what should I do now' });

    expect(answer?.headline).toBe(
      'Start with Retry webhooks without double credit: Keep the old webhook table or drop it?',
    );
    expect(answer?.target).toEqual({ kind: 'session', sessionId: fx.s2.id });
    expect(answer?.items).toEqual([]);
  });

  it('names the projects behind main and the phrase that updates them when no session waits', async () => {
    behindAt = { [fx.ledger.rootPath]: 3, [fx.notify.rootPath]: 1 };

    const { answer } = await say({ text: 'cosa faccio adesso' });

    expect(answer?.headline).toBe('2 projects are behind main. Say "update all my projects"');
    expect(answer?.facts).toEqual([
      { label: 'ledger-core', value: '3 commits behind' },
      { label: 'notify-relay', value: '1 commit behind' },
    ]);
    expect(answer?.target).toBeNull();
  });

  it('gives the phrase to say in the language of the person', async () => {
    behindAt = { [fx.ledger.rootPath]: 3 };
    store.setState({
      voiceLanguage: { choice: 'auto', detected: 'it', settled: 'it', spoken: ['it', 'en'] },
    });

    const { answer } = await say({ text: 'cosa faccio adesso' });

    expect(answer?.headline).toBe(
      '1 project is behind main. Say "aggiorna tutti i progetti a main"',
    );
  });

  it('says nothing waits and points at Tasks when the state is clean', async () => {
    const { answer } = await say({ text: 'what do I do next' });

    expect(answer?.headline).toBe('Nothing waits for you. Pick a task to start');
    expect(answer?.target).toEqual({ kind: 'place', place: 'inbox' });
  });

  it('offers a phrase that the update command takes', () => {
    const update = commandMap.find((command) => command.id === 'project.updateMain');

    expect(update?.phrases.en).toContain('update all my projects');
    expect(update?.phrases.it).toContain('aggiorna tutti i progetti a main');
  });
});
