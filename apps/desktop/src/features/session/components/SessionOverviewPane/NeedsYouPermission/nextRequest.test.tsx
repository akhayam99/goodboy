// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () =>
  (await import('../../../../../store/storyHarness')).dbModuleMock(),
);
vi.mock('../../../../../shared/lib/db', async () =>
  (await import('../../../../../store/storyHarness')).dbLibModuleMock(),
);

import { useRef } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import {
  brandId,
  type IsoDateTime,
  type ProviderRunId,
  type TurnEvent,
  type TurnState,
} from '@goodboy/types';
import { anAgent, aSession } from '@goodboy/types/testing';
import { pressShortcut } from '../../../../../__tests__/helpers/pressKey';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
import { useMoveKeys } from '../../../hooks/useMoveKeys';
import type { OverviewMoves } from '../../../central/next/overviewMovesOf';
import type { ActionCardActions } from '../../../central/next/useActionCardActions';
import { IDLE_HOLD } from '../../../testing/idleHold';
import { NeedsYouSection } from '../NeedsYouSection';
import { needsYouItemsOf } from '../needsYouItemsOf';
import { useSessionPermissionAsk } from '../useSessionPermissionAsk';

const session = aSession();
const SESSION_ID = session.id;
const lead = anAgent({ sessionId: SESSION_ID });
const AT = brandId<IsoDateTime>({ value: '2026-11-27T09:00:00.000Z' });
const RUN = brandId<ProviderRunId>({ value: 'run-ledger-core' });
const BLOCKED: TurnState = { kind: 'blocked', runId: RUN, blockedAt: AT };

type RequestParams = {
  readonly toolUseId: string;
  readonly command: string;
};

const requestOf = ({ toolUseId, command }: RequestParams): TurnEvent => ({
  kind: 'permission_request',
  runId: RUN,
  toolUseId,
  toolName: 'Bash',
  input: { command },
  at: AT,
});

const REQUESTS = [
  requestOf({ toolUseId: 'tool-1', command: 'pnpm test' }),
  requestOf({ toolUseId: 'tool-2', command: 'rm -rf keep' }),
];

const NO_MOVES: OverviewMoves = { needsYou: [], next: [], rest: [] };

const actionsFor: ActionCardActions['actionsFor'] = () => ({
  main: null,
  second: null,
  failure: null,
  isBusy: false,
  agentKind: null,
  menu: null,
  foldedTarget: null,
});

const Probe = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const permission = useSessionPermissionAsk({ sessionId: SESSION_ID, isEnabled: true });
  useMoveKeys({
    sessionId: SESSION_ID,
    containerRef,
    moves: NO_MOVES,
    actionsFor,
  });
  return (
    <div ref={containerRef}>
      <NeedsYouSection
        sessionId={SESSION_ID}
        slots={needsYouItemsOf({
          moves: [],
          questions: [],
          permission,
          leadWaits: [],
          browserAsk: null,
        }).map((item) => ({ item, isGone: false }))}
        mode="free"
        noteById={new Map()}
        actionsFor={actionsFor}
        kickerById={new Map()}
        isMovePrimary
        hold={IDLE_HOLD}
      />
    </div>
  );
};

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(cleanup);

describe('the request that takes the place of an answered one', () => {
  const show = async (): Promise<string[]> => {
    const allowed: string[] = [];
    useAppStore.setState({
      sessions: [session],
      currentSessionId: SESSION_ID,
      sessionPhaseRuns: { [SESSION_ID]: [lead] },
      transcripts: { [lead.id]: REQUESTS },
      agentTurnState: { [lead.id]: BLOCKED },
      allowAndContinue: async ({ toolUseId, runId }) => {
        allowed.push(toolUseId);
        useAppStore.getState().appendTurnEvent(lead.id, SESSION_ID, {
          kind: 'permission_decision',
          runId,
          toolUseId,
          decision: 'allow',
          scope: 'once',
          ruleId: null,
          decidedBy: 'user',
          at: AT,
        });
      },
    });
    render(<Probe />);
    await vi.waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Allow and continue' }).hasAttribute('disabled'),
      ).toBe(false),
    );
    return allowed;
  };

  it('is not allowed by a second press meant for the one before, and gets no focus', async () => {
    const allowed = await show();
    await act(async () => {
      pressShortcut({ id: 'list.open' });
    });
    await vi.waitFor(() => screen.getByText('rm -rf keep'));
    expect(document.activeElement?.tagName).not.toBe('BUTTON');
    await act(async () => {
      pressShortcut({ id: 'list.open' });
    });
    expect(allowed).toEqual(['tool-1']);
  });

  it('is never allowed by a key that is held down', async () => {
    const allowed = await show();
    await act(async () => {
      fireEvent.keyDown(document.body, { key: 'Enter', code: 'Enter', repeat: true });
    });
    expect(allowed).toEqual([]);
    await act(async () => {
      fireEvent.keyDown(document.body, { key: 'Enter', code: 'Enter' });
    });
    expect(allowed).toEqual(['tool-1']);
  });
});
