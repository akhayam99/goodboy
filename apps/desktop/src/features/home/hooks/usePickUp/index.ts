import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { ContextSlot, Session, SessionStageInfo, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { lastTurnBySessionOf } from '../../../../store/slices/session-view/lastTurnBySessionOf';
import { readSessionLines } from '../../../../store/slices/slots/readSessionLines';
import { standingViewOf } from '../../../session/standingViewOf';
import { lastThingOf } from '../../model/lastThingOf';
import { pickUpOf, type PickUpItem } from '../../model/pickUpOf';
import type { TraceRow } from '../../model/traceOf';
import type { WaitingItem } from '../../model/waitingOf';
import { useHomeRead, type HomeRead } from '../useHomeRead';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly sessions: ReadonlyArray<Session>;
  readonly infos: Readonly<Record<string, SessionStageInfo>>;
  readonly waiting: ReadonlyArray<WaitingItem>;
  readonly trace: ReadonlyArray<TraceRow>;
  readonly isTraceReading: boolean;
  readonly now: number;
};

export type SessionLine =
  Readonly<{ status: 'reading' }> | Readonly<{ status: 'known'; text: string | null }>;

export type PickUpRowItem = PickUpItem & Readonly<{ line: SessionLine }>;

export type PickUpModel = Readonly<{
  items: ReadonlyArray<PickUpRowItem>;
  hasMore: boolean;
  read: HomeRead<unknown>;
}>;

type LineParams = {
  readonly slots: ReadonlyArray<ContextSlot> | undefined;
  readonly last: string | null;
  readonly isReading: boolean;
};

const sessionLineOf = ({ slots, last, isReading }: LineParams): SessionLine => {
  const standing = slots === undefined ? null : standingViewOf({ slots, updatedAt: null });
  if (standing !== null) {
    return { status: 'known', text: standing.text };
  }
  return isReading ? { status: 'reading' } : { status: 'known', text: last };
};

export const usePickUp = ({
  workspaceId,
  sessions,
  infos,
  waiting,
  trace,
  isTraceReading,
  now,
}: Params): PickUpModel => {
  const lastTurnBySession = useAppStore(
    useShallow((state) => lastTurnBySessionOf({ state, sessions })),
  );
  const { items, hasMore } = useMemo(
    () =>
      pickUpOf({
        sessions,
        infos,
        lastTurnBySession,
        waitingIds: new Set(waiting.map((item) => item.sessionId)),
        now,
      }),
    [infos, lastTurnBySession, now, sessions, waiting],
  );
  const held = useAppStore(
    useShallow((state) =>
      items.map(({ session }) =>
        state.sessionSlotsLoad[session.id] === 'loaded'
          ? state.sessionSlots[session.id]
          : undefined,
      ),
    ),
  );
  const agents = useAppStore(
    useShallow((state) => items.map(({ session }) => state.sessionPhaseRuns[session.id])),
  );
  const written = useAppStore(
    useShallow((state) =>
      items.map(({ session }) => state.summarizerStatus[session.id]?.lastUpdate ?? ''),
    ),
  );
  const missing = items.filter((_, index) => held[index] === undefined);
  const read = useHomeRead({
    load: () => readSessionLines({ sessionIds: missing.map(({ session }) => session.id) }),
    failureTitle: "Couldn't read where the sessions stand",
    coalesceKey: 'home-lines',
    reloadKey: [
      workspaceId,
      ...missing.map(({ session, at }) => `${session.id}@${at}`).sort(),
      ...written,
    ].join('|'),
  });
  return {
    hasMore,
    read,
    items: items.map((item, index) => {
      const sessionId = item.session.id;
      const stored = read.status === 'ready' ? read.value.get(sessionId) : undefined;
      const slots = held[index] ?? stored;
      return {
        ...item,
        line: sessionLineOf({
          slots,
          last: lastThingOf({ sessionId, trace, agents: agents[index] }),
          isReading: isTraceReading || (slots === undefined && read.status !== 'failed'),
        }),
      };
    }),
  };
};
