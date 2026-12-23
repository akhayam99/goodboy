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

import { aSession, aWorkspace } from '@goodboy/types/testing';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PlanInputStep } from '../../../features/commands/plan';
import { resolveSpokenArgs } from '../../../features/commands/resolve/resolveSpokenArgs';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import type { VoicePorts } from '../../../features/commands/voicePorts';
import type { InboxRecord } from '../../../features/inbox/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  voiceTestKit,
  type StoryStore,
} from '../../storyHarness';
import { sessionPlace } from '../navigation/place';
import { understandUtterance } from './understandUtterance';
import type { UtteranceRoute } from './utteranceRoute';

const workspace = aWorkspace({ name: 'Acme' });
const started = aSession({ goal: 'Check webhook signatures', workspaceId: workspace.id });

type RecordParams = {
  readonly identifier: string;
  readonly title: string;
  readonly isStarted: boolean;
};

const recordOf = ({ identifier, title, isStarted }: RecordParams): InboxRecord => ({
  key: `linear:${identifier}`,
  provider: 'linear',
  kind: 'issue',
  identifier,
  title,
  state: 'open',
  stateLabel: 'Todo',
  updatedAt: '2026-12-22T09:00:00.000Z',
  url: `https://linear.app/acme/issue/${identifier}`,
  context: '',
  payload: {
    provider: 'linear',
    kind: 'issue',
    sessionId: isStarted ? started.id : null,
    issue: {
      id: `id-${identifier}`,
      identifier,
      title,
      description: null,
      url: `https://linear.app/acme/issue/${identifier}`,
      state: { name: 'Todo', type: 'unstarted' },
      team: { key: 'ACME' },
      updatedAt: '2026-12-22T09:00:00.000Z',
    },
  },
});

const LAUNCH: PlanInputStep = {
  commandId: 'record.launch',
  args: { record: { spoken: 'ACME-12' } },
};

let store: StoryStore;
let commandMap: ReadonlyArray<AnyVoiceCommand>;

beforeAll(async () => {
  store = await importStore();
  commandMap = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  store.setState({
    workspaces: [workspace],
    currentWorkspaceId: workspace.id,
    sessions: [started],
    inboxRecordIndex: {
      [workspace.id]: [
        recordOf({
          identifier: 'ACME-12',
          title: 'Retry webhooks on payments-api',
          isStarted: false,
        }),
        recordOf({ identifier: 'ACME-13', title: 'Check webhook signatures', isStarted: true }),
      ],
    },
  });
});

const portsOf = (): VoicePorts => ({
  ...voiceTestKit({ store, extra: commandMap }).ports,
  commands: commandMap,
  resolveArgs: resolveSpokenArgs,
  understand: async () => null,
});

type HearParams = {
  readonly text: string;
  readonly guess?: ReadonlyArray<PlanInputStep>;
};

const hear = async ({ text, guess }: HearParams) => {
  const coordinate = vi.fn(async (): Promise<UtteranceRoute> =>
    guess === undefined ? { kind: 'notUnderstood' } : { kind: 'steps', steps: guess },
  );
  const route = await understandUtterance({ text, language: 'it', ports: portsOf(), coordinate });
  return { route, coordinate };
};

describe('a sentence that asks to start a session for an issue', () => {
  it.each([
    'avvia una sessione per ACME-12',
    'avvia una nuova sessione per ACME-12',
    'nuova sessione per ACME-12',
    'start a session for ACME-12',
    'start a new session for ACME-12',
    'new session for ACME-12',
  ])('reads "%s" as a start from the issue, without the model', async (text) => {
    const { route, coordinate } = await hear({ text });

    expect(coordinate).not.toHaveBeenCalled();
    expect(route).toEqual({ kind: 'steps', steps: [LAUNCH] });
  });

  it.each([
    [
      'riesci ad avviare una nuova sessione per ACME-12?',
      { commandId: 'session.start', args: { goal: 'ACME-12' } },
    ],
    [
      'puoi avviare una sessione per ACME-12?',
      { commandId: 'session.create', args: { project: { spoken: 'ACME-12' } } },
    ],
    [
      'can you start a new session for ACME-12?',
      { commandId: 'session.start', args: { goal: 'the issue ACME-12' } },
    ],
    [
      'nuova sessione con il task che su linear è ACME-12',
      { commandId: 'session.create', args: { goal: 'il task che su linear è ACME-12' } },
    ],
  ])(
    'lands "%s" on the start from the issue whatever start the model picked',
    async (text, step) => {
      const { route } = await hear({ text, guess: [step] });

      expect(route).toEqual({ kind: 'steps', steps: [LAUNCH], isGuessed: true });
    },
  );

  it.each([
    [
      'new session on payments-api to ACME-12',
      {
        commandId: 'session.create',
        args: { project: { spoken: 'payments-api' }, goal: 'ACME-12' },
      },
    ],
    [
      'prepara una sessione per ACME-12 senza partire',
      { commandId: 'session.create', args: { project: { spoken: 'ACME-12' } } },
    ],
  ])('keeps "%s" a session that starts nothing', async (text, step) => {
    const { route } = await hear({ text, guess: [step] });

    expect(route).toEqual({ kind: 'steps', steps: [step], isGuessed: true });
  });

  it('reads a start for an issue with a session as a start, and the command decides', async () => {
    const { route, coordinate } = await hear({ text: 'avvia una sessione per ACME-13' });

    expect(coordinate).not.toHaveBeenCalled();
    expect(route).toEqual({
      kind: 'steps',
      steps: [{ commandId: 'record.launch', args: { record: { spoken: 'ACME-13' } } }],
    });
  });

  it.each(['ACME-13', 'check webhook signatures'])(
    'opens the session, with no card, when "%s" resolves to an issue that has one',
    async (spoken) => {
      const navigate = vi.fn<ReturnType<StoryStore['getState']>['navigate']>();
      store.setState({ navigate });

      await store.getState().startPlan({
        utterance: 'avvia una sessione',
        ports: portsOf(),
        steps: [{ commandId: 'record.launch', args: { record: { spoken } } }],
      });
      const step = store.getState().voicePlan?.steps[0];

      expect(step?.commandId).toBe('record.openSession');
      expect(step?.pending).toBeNull();
      expect(step?.status).toBe('done');
      expect(navigate).toHaveBeenCalledWith({ to: sessionPlace({ sessionId: started.id }) });
    },
  );

  it('still starts a session with no project for a goal in plain words', async () => {
    const { route, coordinate } = await hear({ text: 'avvia una sessione per sistemare i retry' });

    expect(coordinate).not.toHaveBeenCalled();
    expect(route).toEqual({
      kind: 'steps',
      steps: [{ commandId: 'session.start', args: { goal: 'sistemare i retry' } }],
    });
  });
});
