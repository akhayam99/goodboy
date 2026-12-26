import { autoTreeCapUsd, primaryMountIdOf } from '@goodboy/core/auto';
import {
  listAutoAgentsWithoutTree,
  type AutoAgentWithoutTree,
  type InsertAutoTreeOutcome,
} from '@goodboy/db';
import { brandId, type AutoTreeId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { activeLeadOnMount, mountsOfLeadOf } from './mountGuard/activeLeadOnMount';
import { withMountsReserved } from './mountGuard/withMountsReserved';
import { readRunLimit, type RunLimitChoice } from '../runLimit/readRunLimit';
import type { AgentVerbContext } from './verbContext';

type ChosenLimitParams = Readonly<{ choice: Exclude<RunLimitChoice, { kind: 'inherited' }> }>;

const runLimitUsdOf = ({ choice }: ChosenLimitParams): number | null =>
  choice.kind === 'capped' ? choice.usd : null;

export type SessionCapParams = Readonly<{ sessionId: SessionId }>;

export type SessionHereParams = Readonly<{ sessionId: SessionId }>;

export type WorkspaceLimitParams = Readonly<{ workspaceId: string }>;

export type StartAutoTreesParams = Readonly<{
  ctx: AgentVerbContext;
  sessionCapUsd: (params: SessionCapParams) => number | null;
  workspaceLimitUsd: (params: WorkspaceLimitParams) => Promise<number | null>;
}>;

type StartAllParams = StartAutoTreesParams &
  Readonly<{
    isSessionHere?: (params: SessionHereParams) => boolean;
  }>;

export type StartAutoTreeParams = StartAutoTreesParams &
  Readonly<{
    agent: AutoAgentWithoutTree;
  }>;

export const startAutoTree = async ({
  ctx,
  agent,
  sessionCapUsd,
  workspaceLimitUsd,
}: StartAutoTreeParams): Promise<InsertAutoTreeOutcome> => {
  const mounts = await ctx.ports.loadMounts({ sessionId: agent.sessionId });
  const runLimit = await readRunLimit({
    db: ctx.db,
    workspaceId: brandId<WorkspaceId>({ value: agent.workspaceId }),
    agentId: agent.agentId,
  });
  const limitUsd =
    runLimit.kind === 'inherited'
      ? await workspaceLimitUsd({ workspaceId: agent.workspaceId })
      : runLimitUsdOf({ choice: runLimit });
  return ctx.scheduler.createTree({
    id: brandId<AutoTreeId>({ value: ctx.ports.newId() }),
    rootAgentId: agent.agentId,
    sessionId: agent.sessionId,
    primaryMountId: primaryMountIdOf({ agentMountId: agent.mountId ?? null, mounts }),
    capUsd: autoTreeCapUsd({
      sessionCapUsd: sessionCapUsd({ sessionId: agent.sessionId }),
      workspaceLimitUsd: limitUsd,
    }),
  });
};

export const startAutoTrees = async ({
  ctx,
  sessionCapUsd,
  workspaceLimitUsd,
  isSessionHere = () => true,
}: StartAllParams): Promise<number> => {
  const agents = (await listAutoAgentsWithoutTree({ db: ctx.db })).filter(({ sessionId }) =>
    isSessionHere({ sessionId }),
  );
  let created = 0;
  for (const agent of agents) {
    const mountIds = await mountsOfLeadOf({
      db: ctx.db,
      sessionId: agent.sessionId,
      agentId: agent.agentId,
    });
    const outcome = await withMountsReserved({
      mountIds,
      run: async () => {
        const busy = await activeLeadOnMount({
          db: ctx.db,
          sessionId: agent.sessionId,
          agentId: agent.agentId,
        });
        return busy === null
          ? startAutoTree({ ctx, agent, sessionCapUsd, workspaceLimitUsd })
          : null;
      },
    });
    if (outcome?.isCreated === true) {
      created += 1;
    }
  }
  return created;
};
