import { getSessionById, listHoldingRules, type AutoDelegation, type Database } from '@goodboy/db';
import { brandId, type PermissionRule, type ProjectId, type SessionId } from '@goodboy/types';

export type HoldingRules = ReadonlyArray<PermissionRule> | null;

type Params = {
  readonly db: Database;
  readonly delegation: Pick<AutoDelegation, 'target'>;
};

const readRules = async ({ db, delegation }: Params): Promise<HoldingRules> => {
  const { sessionId, projectId } = delegation.target;
  const session =
    typeof sessionId === 'string'
      ? await getSessionById(db, brandId<SessionId>({ value: sessionId }))
      : null;
  return session === null
    ? null
    : listHoldingRules({
        db,
        workspaceId: session.workspaceId,
        sessionId: session.id,
        projectId: typeof projectId === 'string' ? brandId<ProjectId>({ value: projectId }) : null,
      });
};

export const readHoldingRules = ({ db, delegation }: Params): Promise<HoldingRules> =>
  readRules({ db, delegation }).catch((): null => null);
