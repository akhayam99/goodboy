import type { SessionId } from '@goodboy/types';

type Params = Readonly<{
  sessionId: SessionId;
}>;

const starting = new Map<symbol, SessionId>();

const deciding = new Set<Promise<void>>();

export const startingAnswers = {
  begin: ({ sessionId }: Params): (() => void) => {
    const id = Symbol(sessionId);
    starting.set(id, sessionId);
    return () => {
      starting.delete(id);
    };
  },
  decide: (): (() => void) => {
    let isDecided = (): void => undefined;
    const decided = new Promise<void>((resolve) => {
      isDecided = resolve;
    });
    deciding.add(decided);
    return () => {
      deciding.delete(decided);
      isDecided();
    };
  },
  whenDecided: async (): Promise<void> => {
    await Promise.all(deciding);
  },
  count: (): number => starting.size,
  sessionIds: (): ReadonlyArray<SessionId> => [...new Set(starting.values())],
};
