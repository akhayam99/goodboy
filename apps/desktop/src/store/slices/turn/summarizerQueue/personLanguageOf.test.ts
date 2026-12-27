// @vitest-environment happy-dom

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { STANDING_SLOT } from '@goodboy/core/context';
import type { TurnEvent } from '@goodboy/types';
import { anAgent, aSession, nextProviderRunId, TEST_NOW } from '@goodboy/types/testing';
import {
  importStore,
  resetStoryStore,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../storyHarness';
import { personLanguageOf } from './personLanguageOf';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../../storyHarness')).dbModuleMock());

const ITALIAN = "Guarda perché l'export dei pagamenti è lento e dimmi da dove partire";
const ENGLISH = 'Look at why the payout export is slow and tell me where to start';

const session = aSession({ goal: ENGLISH });
const agent = anAgent({ sessionId: session.id });

let store: StoryStore;

type PreferredParams = {
  readonly preferred: string | null;
};

const prefer = ({ preferred }: PreferredParams): void =>
  store.setState({ loadWorkspaceValue: async () => preferred });

const said = (text: string): TurnEvent => ({
  kind: 'user_text',
  runId: nextProviderRunId(),
  text,
  at: TEST_NOW,
});

const language = () => personLanguageOf({ get: store.getState, sessionId: session.id });

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  prefer({ preferred: null });
  store.setState({
    sessions: [session],
    sessionPhaseRuns: { [session.id]: [agent] },
    sessionLanguageAnchor: {},
    sessionSlots: {},
    transcripts: {},
  });
});

describe('the language of the line for the person', () => {
  it('is the one set for the workspace, whatever anybody writes', async () => {
    prefer({ preferred: 'fr' });
    store.setState({ sessionLanguageAnchor: { [session.id]: ITALIAN } });

    expect(await language()).toBe('French');
  });

  it('is the one of the last message of the person', async () => {
    store.setState({ sessionLanguageAnchor: { [session.id]: ITALIAN } });

    expect(await language()).toBe('Italian');
  });

  it('is the one of the first message when the last is too short to tell', async () => {
    store.setState({
      sessionLanguageAnchor: { [session.id]: 'ok' },
      transcripts: { [agent.id]: [said(ITALIAN)] },
    });

    expect(await language()).toBe('Italian');
  });

  it('stays what the line already was before a goal the summary wrote in English', async () => {
    const text = "L'export è ancora lento e non è cambiato niente.";
    store.setState({
      sessionSlots: {
        [session.id]: [
          { key: 'goal', value: ENGLISH, enabled: true },
          { key: STANDING_SLOT, value: JSON.stringify({ text, at: TEST_NOW }), enabled: true },
        ],
      },
    });

    expect(await language()).toBe('Italian');
  });

  it('is the one of the goal when nobody wrote yet', async () => {
    expect(await language()).toBe('English');
  });

  it('is unknown when nothing says it', async () => {
    store.setState({ sessions: [{ ...session, goal: 'Fix CI' }] });

    expect(await language()).toBeNull();
  });
});
