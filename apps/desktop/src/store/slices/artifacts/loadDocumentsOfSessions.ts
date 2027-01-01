import type { SessionArtifact, SessionId } from '@goodboy/types';
import { listArtifactsForSessions } from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { isLiveSession } from '../../../shared/utils/isLiveSession';
import type { GetFn, SetFn } from './types';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
};

type ReadParams = Pick<Deps, 'set'> & {
  readonly sessionIds: ReadonlyArray<SessionId>;
};

const readDocuments = async ({ set, sessionIds }: ReadParams): Promise<void> => {
  const artifacts = await listArtifactsForSessions({ db: tauriDatabase, sessionIds });
  const bySession = new Map(
    sessionIds.map((sessionId) => [sessionId, new Array<SessionArtifact>()]),
  );
  for (const artifact of artifacts) {
    bySession.get(artifact.sessionId)?.push(artifact);
  }
  set((state) => ({
    sessionArtifacts: { ...Object.fromEntries(bySession), ...state.sessionArtifacts },
  }));
};

const readPlanComments = async ({ get }: Pick<Deps, 'get'>): Promise<void> => {
  const { sessions, sessionArtifacts, artifactComments } = get();
  const planned = sessions.filter(
    (session) =>
      isLiveSession({ session }) &&
      artifactComments[session.id] === undefined &&
      (sessionArtifacts[session.id] ?? []).some((artifact) => artifact.kind === 'plan'),
  );
  for (const session of planned) {
    await get().loadArtifactComments({ sessionId: session.id });
  }
};

const readMissing = async ({ set, get }: Deps): Promise<void> => {
  const { sessions, sessionArtifacts } = get();
  const sessionIds = sessions
    .filter((session) => isLiveSession({ session }) && sessionArtifacts[session.id] === undefined)
    .map((session) => session.id);
  if (sessionIds.length > 0) {
    await readDocuments({ set, sessionIds });
  }
  await readPlanComments({ get });
};

export const loadDocumentsOfSessions = ({ set, get }: Deps) => {
  let reading: Promise<void> | null = null;
  return (): Promise<void> => {
    reading ??= readMissing({ set, get }).finally(() => {
      reading = null;
    });
    return reading;
  };
};
