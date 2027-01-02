import { listHoldingRules } from '@goodboy/db/permission-rules';
import { ruleAgainstOf, type RunAct } from '@goodboy/core/permissions';
import type { ProjectId, SessionId, WorkspaceId } from '@goodboy/types';
import { tauriDatabase } from '../../../shared/lib/db';
import { useAppStore } from '../../../store/store';
import { bridgeText } from './bridgeText';
import type { SeriesBridgeOutcome } from './series';

type BridgeArgs = Readonly<Record<string, unknown>>;

export type RulesBridgeRequest = {
  readonly id: string;
  readonly provider: 'rules';
  readonly verb: string;
  readonly workspaceId: WorkspaceId;
  readonly sessionId: SessionId;
  readonly projectId: ProjectId | null;
  readonly args: BridgeArgs;
};

type Params = {
  readonly request: RulesBridgeRequest;
};

const actsOf = ({ request }: Params): ReadonlyArray<RunAct> => {
  const act = bridgeText({ args: request.args, key: 'act' });
  const push: RunAct = {
    kind: 'push',
    branch: bridgeText({ args: request.args, key: 'branch' }),
    isForce: request.args['isForce'] === true,
  };
  switch (act) {
    case 'push':
      return [push];
    case 'pullRequest':
      return [{ kind: 'pullRequest' }, push];
    case 'merge':
      return [{ kind: 'merge' }];
    default:
      return [];
  }
};

const ruleProjectIdsOf = async ({ request }: Params): Promise<ReadonlyArray<ProjectId | null>> => {
  if (request.projectId !== null) {
    return [request.projectId];
  }
  if (request.sessionId === '') {
    return [null];
  }
  const mounts = await useAppStore.getState().loadSessionMounts({ sessionId: request.sessionId });
  const ids = new Set(mounts.map(({ projectId }) => projectId));
  return ids.size === 0 ? [null] : [...ids];
};

export const executeRulesRequest = async ({ request }: Params): Promise<SeriesBridgeOutcome> => {
  const acts = actsOf({ request });
  if (request.verb !== 'check' || acts.length === 0) {
    return { ok: false, error: `unhandled rules command: ${request.verb}` };
  }
  const lists = await Promise.all(
    (await ruleProjectIdsOf({ request })).map((projectId) =>
      listHoldingRules({
        db: tauriDatabase,
        workspaceId: request.workspaceId,
        sessionId: request.sessionId,
        projectId,
      }),
    ),
  );
  const rules = lists.flat();
  const sentences = acts.map((act) => ruleAgainstOf({ rules, act }));
  return { ok: true, data: { rule: sentences.find((sentence) => sentence !== null) ?? null } };
};
