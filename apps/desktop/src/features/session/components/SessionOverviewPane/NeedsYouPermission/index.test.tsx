// @vitest-environment happy-dom
vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  brandId,
  type IsoDateTime,
  type ProviderRunId,
  type TurnEvent,
  type TurnState,
} from '@goodboy/types';
import { anAgent, aSession } from '@goodboy/types/testing';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../../../../store/storyHarness';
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

const request: Extract<TurnEvent, { kind: 'permission_request' }> = {
  kind: 'permission_request',
  runId: RUN,
  toolUseId: 'tool-1',
  toolName: 'Bash',
  input: { command: 'pnpm test in payments-api' },
  at: AT,
};

const decision: TurnEvent = {
  kind: 'permission_decision',
  runId: RUN,
  toolUseId: 'tool-1',
  decision: 'allow',
  scope: 'once',
  ruleId: null,
  decidedBy: 'user',
  at: AT,
};

let useAppStore: StoryStore;

const actionsFor: ActionCardActions['actionsFor'] = () => ({
  main: null,
  second: null,
  failure: null,
  isBusy: false,
  agentKind: null,
  menu: null,
  foldedTarget: null,
});

type ProbeProps = {
  readonly isGone?: boolean;
};

const Probe = ({ isGone = false }: ProbeProps) => {
  const permission = useSessionPermissionAsk({ sessionId: SESSION_ID, isEnabled: true });
  return (
    <NeedsYouSection
      sessionId={SESSION_ID}
      slots={needsYouItemsOf({
        moves: [],
        questions: [],
        permission,
        leadWaits: [],
        browserAsk: null,
      }).map((item) => ({ item, isGone }))}
      mode="free"
      noteById={new Map()}
      actionsFor={actionsFor}
      kickerById={new Map()}
      isMovePrimary
      hold={IDLE_HOLD}
    />
  );
};

const waits = ({ isBlocked }: { readonly isBlocked: boolean }) =>
  useAppStore.setState({
    sessionPhaseRuns: { [SESSION_ID]: [lead] },
    transcripts: { [lead.id]: isBlocked ? [request] : [] },
    agentTurnState: isBlocked ? { [lead.id]: BLOCKED } : {},
  });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

const ready = (): Promise<void> =>
  waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Allow and continue' }).hasAttribute('disabled'),
    ).toBe(false),
  );

beforeEach(async () => {
  await resetStoryStore();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('Needs you for a Lead waiting on a permission', () => {
  it('shows exactly one tile with one action that allows the call', () => {
    waits({ isBlocked: true });
    render(<Probe />);
    expect(document.querySelectorAll('[data-move^="permission:"]')).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Allow and continue' })).toHaveLength(1);
  });

  it('allows through the existing action and drops the tile once answered', async () => {
    waits({ isBlocked: true });
    const allowAndContinue = vi.fn(async () => {
      useAppStore.setState((state) => ({
        transcripts: { ...state.transcripts, [lead.id]: [request, decision] },
        agentTurnState: {},
      }));
    });
    useAppStore.setState({ allowAndContinue });
    render(<Probe />);
    await ready();
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Allow and continue' }));
    });
    expect(allowAndContinue).toHaveBeenCalledTimes(1);
    expect(document.querySelectorAll('[data-move^="permission:"]')).toHaveLength(0);
  });

  it('shows the whole request beside Allow, with Deny', () => {
    waits({ isBlocked: true });
    render(<Probe />);
    expect(screen.getByRole('group', { name: 'What will run' }).textContent).toContain(
      'pnpm test in payments-api',
    );
    screen.getByRole('button', { name: 'Deny' });
    expect(screen.queryByRole('button', { name: /full request/ })).toBeNull();
  });

  it('has no Allow and no verb for the key while a part is hidden', () => {
    const command = Array.from({ length: 13 }, (_, index) => `echo ${index}`).join('\n');
    waits({ isBlocked: true });
    useAppStore.setState({ transcripts: { [lead.id]: [{ ...request, input: { command } }] } });
    render(<Probe />);
    expect(screen.queryByRole('button', { name: 'Allow and continue' })).toBeNull();
    expect(document.querySelector('[data-move-verb]')).toBeNull();
    screen.getByRole('button', { name: 'Deny' });
    fireEvent.click(screen.getByRole('button', { name: 'Show all 13 lines' }));
    screen.getByRole('button', { name: 'Allow and continue' });
    expect(document.querySelector('[data-move-verb]')).toBeNull();
  });

  it('loads the transcript of a blocked agent that has none yet', () => {
    const loadAgentTranscript = vi.fn(async () => undefined);
    useAppStore.setState({
      loadAgentTranscript,
      sessionPhaseRuns: { [SESSION_ID]: [lead] },
      transcripts: {},
      agentTurnState: { [lead.id]: BLOCKED },
    });
    render(<Probe />);
    expect(loadAgentTranscript).toHaveBeenCalledWith(SESSION_ID, lead.id, { isSelecting: false });
  });

  it.each([
    { name: 'keeps the row when the press was refused', afterMs: 50, denied: 0, rows: 1 },
    { name: 'drops the row when the press counted', afterMs: 1000, denied: 1, rows: 0 },
  ])('$name and another window answers', async ({ afterMs, denied, rows }) => {
    const clock = vi.spyOn(performance, 'now').mockReturnValue(1000);
    const denyWithReason = vi.fn(async () => undefined);
    waits({ isBlocked: true });
    useAppStore.setState({ denyWithReason });
    const page = render(<Probe />);
    const deny = screen.getByRole('button', { name: 'Deny' });
    clock.mockReturnValue(1000 + afterMs);
    await act(async () => {
      fireEvent.pointerDown(deny);
      fireEvent.click(deny, { detail: 1 });
    });
    expect(denyWithReason).toHaveBeenCalledTimes(denied);

    page.rerender(<Probe isGone />);

    expect(document.querySelectorAll('[data-needs-you-item="permission"]')).toHaveLength(rows);
  });

  it('shows no tile when nothing waits', () => {
    waits({ isBlocked: false });
    render(<Probe />);
    expect(document.querySelector('[data-overview-section="needs-you"]')).toBeNull();
  });
});
