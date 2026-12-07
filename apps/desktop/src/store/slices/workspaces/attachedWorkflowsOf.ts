import type { Workflow } from '@goodboy/types';
import { invokeWorkflowsForSession } from '../../../features/workflows/workflows';
import type { GetFn } from './types';

type Params = {
  readonly get: GetFn;
  readonly phaseTemplates: ReadonlyArray<Workflow>;
};

type AttachedWorkflows = {
  readonly sessionWorkflows: Record<string, ReadonlyArray<Workflow>>;
  readonly mergedTemplates: ReadonlyArray<Workflow>;
};

export const attachedWorkflowsOf = async ({
  get,
  phaseTemplates,
}: Params): Promise<AttachedWorkflows> => {
  const workflowById = new Map(phaseTemplates.map((t) => [t.id, t]));
  const extraById = new Map<string, Workflow>();
  const needBackfill = get().sessions.filter((s) =>
    s.workflowRuns.some((r) => !workflowById.has(r.workflowId)),
  );
  await Promise.all(
    needBackfill.map(async (s) => {
      const attached = await invokeWorkflowsForSession(s.id).catch(() => []);
      for (const wf of attached) {
        if (!workflowById.has(wf.id)) {
          extraById.set(wf.id, wf);
        }
      }
    }),
  );
  const resolveById = new Map<string, Workflow>([...workflowById, ...extraById]);
  const sessionWorkflows: Record<string, ReadonlyArray<Workflow>> = {};
  for (const s of get().sessions) {
    sessionWorkflows[s.id] = [...new Set(s.workflowRuns.map((r) => r.workflowId))]
      .map((wid) => resolveById.get(wid) ?? null)
      .filter((w): w is Workflow => w !== null);
  }
  return { sessionWorkflows, mergedTemplates: [...phaseTemplates, ...extraById.values()] };
};
