import type { Session, Workflow } from '@goodboy/types';
import { countNoun } from '../../../../shared/utils/countNoun';
import { joinFacts } from '../../../../shared/utils/joinFacts';
import { NAMES } from '../../../../shared/utils/names';

export type WorkerRow = {
  readonly kind: 'you' | 'lead';
  readonly title: string;
  readonly detail: string;
};

type Params = {
  readonly name: string;
  readonly roles: ReadonlyArray<string>;
  readonly workflows: ReadonlyArray<Workflow>;
  readonly sessions: ReadonlyArray<Session>;
  readonly sinceMs: number | null;
};

type MostRunParams = Pick<Params, 'workflows' | 'sessions' | 'sinceMs'>;

type MostRun = {
  readonly name: string;
  readonly count: number;
};

const mostRunOf = ({ workflows, sessions, sinceMs }: MostRunParams): MostRun | null => {
  const counts = new Map<string, number>();
  for (const session of sessions) {
    for (const run of session.workflowRuns) {
      const startedMs = run.createdAt === undefined ? null : Date.parse(run.createdAt);
      if (run.discardedAt !== undefined || startedMs === null) {
        continue;
      }
      if (sinceMs !== null && startedMs < sinceMs) {
        continue;
      }
      counts.set(run.workflowId, (counts.get(run.workflowId) ?? 0) + 1);
    }
  }
  let best: MostRun | null = null;
  for (const workflow of workflows) {
    const count = counts.get(workflow.id) ?? 0;
    if (count > (best?.count ?? 0)) {
      best = { name: workflow.name, count };
    }
  }
  return best;
};

export const workersOf = ({
  name,
  roles,
  workflows,
  sessions,
  sinceMs,
}: Params): ReadonlyArray<WorkerRow> => {
  const mostRun = mostRunOf({ workflows, sessions, sinceMs });
  const trimmed = name.trim();
  const roleLine = roles.map((role) => role.toLowerCase()).join(', ');
  return [
    {
      kind: 'you',
      title: trimmed === '' ? 'You' : trimmed,
      detail: joinFacts({ facts: [trimmed === '' ? null : 'You', roleLine] }),
    },
    {
      kind: 'lead',
      title: `${NAMES.lead} and ${countNoun({ count: workflows.length, one: 'workflow' })}`,
      detail:
        mostRun === null
          ? 'No workflow ran this month'
          : `${mostRun.name} ran ${countNoun({ count: mostRun.count, one: 'time' })} this month`,
    },
  ];
};
