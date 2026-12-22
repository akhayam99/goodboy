// @vitest-environment happy-dom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { brandId, type IsoDateTime, type SessionId } from '@goodboy/types';
import type { NudgeEvent } from '@goodboy/db';

const { listNudgeEvents, insertNudgeEvent, deleteNudgeEvent } = vi.hoisted(() => ({
  listNudgeEvents: vi.fn(async (): Promise<ReadonlyArray<NudgeEvent>> => []),
  insertNudgeEvent: vi.fn(async (_db: unknown, _event: NudgeEvent): Promise<void> => undefined),
  deleteNudgeEvent: vi.fn(async (_params: unknown): Promise<void> => undefined),
}));

vi.mock('@goodboy/db', async () =>
  (await import('../../../test/dbMock')).createDbMock({
    listNudgeEvents,
    insertNudgeEvent,
    deleteNudgeEvent,
  }),
);
vi.mock('../../../shared/lib/db', () => ({ tauriDatabase: {} }));

import { STORE_IMPORT_TIMEOUT_MS, importStore, type StoryStore } from '../../../store/storyHarness';
import { recordNextStepOutcome, revertNextStepOutcome, useNextStepOutcomes } from '.';

const sessionId = 'session-1' as SessionId;

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(() => {
  vi.clearAllMocks();
  useAppStore.setState({ sessionNextStepOutcomes: {}, sessionDismissedNextSteps: {} });
});

afterEach(cleanup);

describe('useNextStepOutcomes', () => {
  it('turns the loaded events into gate outcomes', async () => {
    listNudgeEvents.mockResolvedValue([
      {
        id: 'ev-1',
        sessionId,
        ts: '2026-01-01T00:00:00.000Z' as IsoDateTime,
        kind: 'next:push-branch',
        contextJson: null,
        outcome: 'dismissed',
        outcomeTs: '2026-01-01T00:00:00.000Z' as IsoDateTime,
      },
      {
        id: 'ev-2',
        sessionId,
        ts: '2026-01-02T00:00:00.000Z' as IsoDateTime,
        kind: 'scope-mismatch',
        contextJson: null,
        outcome: 'accepted',
        outcomeTs: '2026-01-02T00:00:00.000Z' as IsoDateTime,
      },
    ] satisfies ReadonlyArray<NudgeEvent>);

    const view = renderHook(() => useNextStepOutcomes({ sessionId }));

    await waitFor(() => expect(view.result.current.outcomes).toHaveLength(1));
    expect(view.result.current.outcomes[0]).toEqual({
      kind: 'push-branch',
      outcome: 'dismissed',
      at: '2026-01-01T00:00:00.000Z',
    });
  });

  it('turns a dismissed event carrying a fingerprint into the dismissed set', async () => {
    listNudgeEvents.mockResolvedValue([
      {
        id: 'ev-1',
        sessionId,
        ts: '2026-01-01T00:00:00.000Z' as IsoDateTime,
        kind: 'next:push-branch',
        contextJson: JSON.stringify({ fingerprint: 'push-branch:mount-web:4' }),
        outcome: 'dismissed',
        outcomeTs: '2026-01-01T00:00:00.000Z' as IsoDateTime,
      },
    ] satisfies ReadonlyArray<NudgeEvent>);

    const view = renderHook(() => useNextStepOutcomes({ sessionId }));

    await waitFor(() =>
      expect(view.result.current.dismissedFingerprints.has('push-branch:mount-web:4')).toBe(true),
    );
  });

  it('drops a fingerprint from the dismissed set once it was later accepted', async () => {
    listNudgeEvents.mockResolvedValue([
      {
        id: 'ev-1',
        sessionId,
        ts: '2026-01-01T00:00:00.000Z' as IsoDateTime,
        kind: 'next:push-branch',
        contextJson: JSON.stringify({ fingerprint: 'push-branch:mount-web:4' }),
        outcome: 'dismissed',
        outcomeTs: '2026-01-01T00:00:00.000Z' as IsoDateTime,
      },
      {
        id: 'ev-2',
        sessionId,
        ts: '2026-01-02T00:00:00.000Z' as IsoDateTime,
        kind: 'next:push-branch',
        contextJson: JSON.stringify({ fingerprint: 'push-branch:mount-web:4' }),
        outcome: 'accepted',
        outcomeTs: '2026-01-02T00:00:00.000Z' as IsoDateTime,
      },
    ] satisfies ReadonlyArray<NudgeEvent>);

    const view = renderHook(() => useNextStepOutcomes({ sessionId }));

    await waitFor(() => expect(view.result.current.loadedFor).toBe(sessionId));
    expect(view.result.current.dismissedFingerprints.has('push-branch:mount-web:4')).toBe(false);
  });

  it('names the session the loaded set belongs to, and none before the load', async () => {
    let answer: (events: ReadonlyArray<NudgeEvent>) => void = () => undefined;
    listNudgeEvents.mockImplementationOnce(
      () =>
        new Promise<ReadonlyArray<NudgeEvent>>((resolve) => {
          answer = resolve;
        }),
    );

    const view = renderHook(() => useNextStepOutcomes({ sessionId }));
    expect(view.result.current.loadedFor).toBeNull();

    answer([]);
    await waitFor(() => expect(view.result.current.loadedFor).toBe(sessionId));
  });

  it('fetches every event for the session, no time window', async () => {
    listNudgeEvents.mockResolvedValue([]);
    const view = renderHook(() => useNextStepOutcomes({ sessionId }));

    await waitFor(() => expect(view.result.current.loadedFor).toBe(sessionId));
    expect(listNudgeEvents).toHaveBeenCalledOnce();
    expect(listNudgeEvents).toHaveBeenCalledWith({
      db: {},
      sessionId,
      sinceTs: new Date(0).toISOString(),
    });
  });

  it('keeps a dismissal in the set past 14 days, it only clears on acceptance', async () => {
    listNudgeEvents.mockResolvedValue([
      {
        id: 'ev-1',
        sessionId,
        ts: '2020-01-01T00:00:00.000Z' as IsoDateTime,
        kind: 'next:push-branch',
        contextJson: JSON.stringify({ fingerprint: 'push-branch:mount-web:4' }),
        outcome: 'dismissed',
        outcomeTs: '2020-01-01T00:00:00.000Z' as IsoDateTime,
      },
    ] satisfies ReadonlyArray<NudgeEvent>);

    const view = renderHook(() => useNextStepOutcomes({ sessionId }));

    await waitFor(() =>
      expect(view.result.current.dismissedFingerprints.has('push-branch:mount-web:4')).toBe(true),
    );
  });

  it('draws a revisit from the store and reads nothing again', () => {
    useAppStore.setState({
      sessionNextStepOutcomes: { [sessionId]: [] },
      sessionDismissedNextSteps: { [sessionId]: new Set(['push-branch:mount-web:4']) },
    });

    const view = renderHook(() => useNextStepOutcomes({ sessionId }));

    expect(view.result.current.loadedFor).toBe(sessionId);
    expect(view.result.current.dismissedFingerprints.has('push-branch:mount-web:4')).toBe(true);
    expect(listNudgeEvents).not.toHaveBeenCalled();
  });

  it('reloads when the session changes', async () => {
    listNudgeEvents.mockResolvedValue([]);
    const view = renderHook(
      ({ id }: { readonly id: SessionId }) => useNextStepOutcomes({ sessionId: id }),
      { initialProps: { id: sessionId } },
    );
    await waitFor(() => expect(view.result.current.loadedFor).toBe(sessionId));

    view.rerender({ id: 'session-2' as SessionId });

    await waitFor(() => expect(view.result.current.loadedFor).toBe('session-2'));
    expect(listNudgeEvents).toHaveBeenCalledTimes(2);
  });

  it('drops the late answer of the session it left', async () => {
    const otherSessionId: SessionId = JSON.parse(JSON.stringify('session-2'));
    const at: IsoDateTime = JSON.parse(JSON.stringify('2026-01-01T00:00:00.000Z'));
    type DismissedParams = { readonly id: SessionId; readonly fingerprint: string };
    const dismissedOf = ({ id, fingerprint }: DismissedParams): NudgeEvent => ({
      id: `ev-${id}`,
      sessionId: id,
      ts: at,
      kind: 'next:fix-checks',
      contextJson: JSON.stringify({ fingerprint }),
      outcome: 'dismissed',
      outcomeTs: at,
    });
    let answerFirst: (events: ReadonlyArray<NudgeEvent>) => void = () => undefined;
    listNudgeEvents
      .mockImplementationOnce(
        () =>
          new Promise<ReadonlyArray<NudgeEvent>>((resolve) => {
            answerFirst = resolve;
          }),
      )
      .mockResolvedValueOnce([
        dismissedOf({ id: otherSessionId, fingerprint: 'fix-checks:mount-web:318' }),
      ]);
    const view = renderHook(
      ({ id }: { readonly id: SessionId }) => useNextStepOutcomes({ sessionId: id }),
      { initialProps: { id: sessionId } },
    );
    view.rerender({ id: otherSessionId });
    await waitFor(() =>
      expect(view.result.current.dismissedFingerprints.has('fix-checks:mount-web:318')).toBe(true),
    );

    answerFirst([dismissedOf({ id: sessionId, fingerprint: 'fix-checks:mount-web:204' })]);
    await Promise.resolve();

    expect(view.result.current.dismissedFingerprints.has('fix-checks:mount-web:204')).toBe(false);
    expect(view.result.current.dismissedFingerprints.has('fix-checks:mount-web:318')).toBe(true);
  });
});

describe('recordNextStepOutcome', () => {
  it('writes a settled next-step event', async () => {
    await recordNextStepOutcome({ sessionId, kind: 'open-pr', outcome: 'accepted' });

    expect(insertNudgeEvent).toHaveBeenCalledTimes(1);
    const call = insertNudgeEvent.mock.calls[0];
    const event = call?.[1];
    expect(event).toMatchObject({
      sessionId,
      kind: 'next:open-pr',
      outcome: 'accepted',
    });
    expect(event?.outcomeTs).not.toBeNull();
  });

  it('carries the fingerprint in contextJson when given one', async () => {
    await recordNextStepOutcome({
      sessionId,
      kind: 'push-branch',
      outcome: 'dismissed',
      fingerprint: 'push-branch:mount-web:4',
    });

    const event = insertNudgeEvent.mock.calls[0]?.[1];
    expect(event?.contextJson).toBe(JSON.stringify({ fingerprint: 'push-branch:mount-web:4' }));
  });

  it('swallows a write failure instead of throwing', async () => {
    insertNudgeEvent.mockRejectedValueOnce(new Error('offline'));
    await expect(
      recordNextStepOutcome({ sessionId, kind: 'push-branch', outcome: 'dismissed' }),
    ).resolves.toBeNull();
  });

  it('hands back the id of the written event', async () => {
    const id = await recordNextStepOutcome({ sessionId, kind: 'open-pr', outcome: 'dismissed' });

    expect(id).toBe(insertNudgeEvent.mock.calls[0]?.[1].id);
  });
});

describe('a write with no screen open', () => {
  const at = brandId<IsoDateTime>({ value: '2026-01-01T00:00:00.000Z' });
  const dismissed = {
    id: 'ev-1',
    sessionId,
    ts: at,
    kind: 'next:push-branch',
    contextJson: JSON.stringify({ fingerprint: 'push-branch:mount-web:4' }),
    outcome: 'dismissed',
    outcomeTs: at,
  } satisfies NudgeEvent;

  it('shows a card put away just before the session was left as put away on return', async () => {
    useAppStore.setState({
      sessionNextStepOutcomes: { [sessionId]: [] },
      sessionDismissedNextSteps: { [sessionId]: new Set<string>() },
    });
    listNudgeEvents.mockResolvedValue([dismissed]);

    await recordNextStepOutcome({
      sessionId,
      kind: 'push-branch',
      outcome: 'dismissed',
      fingerprint: 'push-branch:mount-web:4',
    });

    await waitFor(() =>
      expect(
        useAppStore.getState().sessionDismissedNextSteps[sessionId]?.has('push-branch:mount-web:4'),
      ).toBe(true),
    );
  });

  it('brings the card back after the undo', async () => {
    useAppStore.setState({
      sessionNextStepOutcomes: { [sessionId]: [] },
      sessionDismissedNextSteps: { [sessionId]: new Set(['push-branch:mount-web:4']) },
    });
    listNudgeEvents.mockResolvedValue([]);

    await revertNextStepOutcome({ sessionId, id: 'ev-1' });

    await waitFor(() =>
      expect(useAppStore.getState().sessionDismissedNextSteps[sessionId]?.size).toBe(0),
    );
  });
});

describe('revertNextStepOutcome', () => {
  it('deletes the named event of that session', async () => {
    await revertNextStepOutcome({ sessionId, id: 'ev-9' });

    expect(deleteNudgeEvent).toHaveBeenCalledWith({ db: {}, sessionId, id: 'ev-9' });
  });
});
