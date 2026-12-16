// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { listVoiceThreads, saveVoiceThread } from '@goodboy/db/voice-thread';
import { brandId, type VoiceThreadRecord, type WorkspaceId } from '@goodboy/types';
import { aSession } from '@goodboy/types/testing';
import {
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  voiceTestKit,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../../store/storyHarness';
import type { Answer } from '../../commands/answer';
import type { Plan } from '../../commands/plan';
import { FloatAnswer } from './VoiceAnywhere/FloatAnswer';
import { PlanStepItem } from './VoicePage/PlanStepItem';
import { TalkingAbout } from './TalkingAbout';

const NORTHWIND = brandId<WorkspaceId>({ value: 'ws-northwind' });
const CARD = aSession({ goal: 'New appointments card', workspaceId: NORTHWIND });

type ThreadParams = {
  readonly minutesAgo: number;
};

const threadOf = ({ minutesAgo }: ThreadParams): VoiceThreadRecord => {
  const at = new Date(Date.now() - minutesAgo * 60_000).toISOString();
  return {
    id: 'thread-appointments',
    workspaceId: NORTHWIND,
    startedAt: at,
    lastAt: at,
    summary: 'Asked about the new appointments card.',
    focus: [
      { kind: 'session', id: CARD.id, label: 'New appointments card' },
      { kind: 'pullRequest', id: 'ledger-core#412', label: 'PR #412' },
      { kind: 'agent', id: 'agent-reviewer', label: 'Reviewer' },
    ],
    turns: [],
  };
};

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  await storySqlite().execute(
    "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, 'Northwind', 'northwind', 1, 1)",
    [NORTHWIND],
  );
  store.setState({ sessions: [CARD], currentSessionId: CARD.id, currentWorkspaceId: NORTHWIND });
});

afterEach(() => {
  cleanup();
});

describe('what the voice is talking about', () => {
  it('shows the two newest things from the saved thread and clears them into a new topic', async () => {
    await saveVoiceThread({ db: storySqlite(), record: threadOf({ minutesAgo: 2 }) });

    render(<TalkingAbout />);

    await screen.findByText('Talking about: New appointments card · PR #412 …');
    fireEvent.click(screen.getByRole('button', { name: 'Start a new topic' }));

    await waitFor(() => expect(document.querySelector('[data-voice-topic]')).toBeNull());
    const rows = await listVoiceThreads({ db: storySqlite(), workspaceId: NORTHWIND });
    expect(rows).toHaveLength(2);
    expect(rows[1]?.summary).toBe('Asked about the new appointments card.');
    expect(store.getState().voiceThread?.focus).toEqual([]);
  });

  it('shows nothing once the thread has been idle for thirty minutes', async () => {
    store.setState({ voiceThread: threadOf({ minutesAgo: 31 }) });

    render(<TalkingAbout />);

    expect(document.querySelector('[data-voice-topic]')).toBeNull();
  });

  it('shows on the floating answer card, where follow-ups start', async () => {
    store.setState({ voiceThread: threadOf({ minutesAgo: 2 }) });
    const kit = voiceTestKit({ store });
    const answer: Answer = {
      headline: 'No: checks failing on Show the new appointments card',
      facts: [],
      target: null,
      items: [],
      asOf: Date.now(),
      refresh: null,
    };
    const plan: Plan = {
      id: 'plan-ask',
      utterance: 'la PR è verde?',
      language: 'it',
      source: 'voice',
      status: 'done',
      screen: { sessionId: null },
      steps: [],
    };

    render(
      <FloatAnswer
        floatId="float-ask"
        plan={plan}
        answer={answer}
        stepIndex={0}
        ports={kit.ports}
      />,
    );

    await screen.findByText('Talking about: New appointments card · PR #412 …');
  });

  it('marks a step whose target came from earlier in the conversation', () => {
    const kit = voiceTestKit({ store });
    const plan: Plan = {
      id: 'plan-open',
      utterance: 'aprila',
      language: 'it',
      source: 'voice',
      status: 'done',
      screen: { sessionId: null },
      steps: [
        {
          index: 0,
          commandId: 'test.navigate',
          raw: { sessionId: { spoken: 'it' } },
          status: 'done',
          describe: 'Open New appointments card',
          resolved: { sessionId: CARD.id },
          picked: {},
          pending: null,
          isConfirmed: false,
          outcome: { isOk: true, touched: [] },
          reason: null,
          undoId: null,
          inverse: null,
          seen: null,
          fromEarlier: ['sessionId'],
        },
      ],
    };
    const [step] = plan.steps;
    if (step === undefined) {
      throw new Error('no step');
    }

    render(
      <PlanStepItem
        plan={plan}
        step={step}
        ports={kit.ports}
        isSpoken={false}
        shouldTakeFocus={false}
      />,
    );

    screen.getByText('Open New appointments card (from earlier)');
  });
});
