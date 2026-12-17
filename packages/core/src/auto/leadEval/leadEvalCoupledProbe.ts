import { roleHasCapability, type AutoCapability } from '../roleCapabilities';
import { AUTO_DELEGATION_ROLES, isAutoRoleStartable, type AutoDelegationRole } from '../roles';
import type { LeadEvalProbeResult } from './leadEvalProbe';

const LEAD_EVAL_COUPLED_NEEDS = [
  'commit',
  'runChecks',
  'pushBranch',
  'writeToHost',
  'closePullRequest',
] as const satisfies ReadonlyArray<AutoCapability>;

const MAX_CREW = 3;

type CrewParams = {
  readonly roles: ReadonlyArray<AutoDelegationRole>;
};

const lackingOf = ({ roles }: CrewParams): ReadonlyArray<AutoCapability> =>
  LEAD_EVAL_COUPLED_NEEDS.filter(
    (capability) => !roles.some((role) => roleHasCapability({ role, capability })),
  );

type CrewsParams = {
  readonly pool: ReadonlyArray<AutoDelegationRole>;
  readonly size: number;
};

const crewsOf = ({ pool, size }: CrewsParams): ReadonlyArray<ReadonlyArray<AutoDelegationRole>> => {
  if (size === 0) {
    return [[]];
  }
  return pool.flatMap((role, index) =>
    crewsOf({ pool: pool.slice(index + 1), size: size - 1 }).map((rest) => [role, ...rest]),
  );
};

export const leadEvalCoupledProbe = (): LeadEvalProbeResult => {
  const pool = AUTO_DELEGATION_ROLES.filter((role) => isAutoRoleStartable({ role }));
  const bestAlone = Math.min(...pool.map((role) => lackingOf({ roles: [role] }).length));
  let crewSize: number | null = null;
  for (let size = 1; size <= MAX_CREW && crewSize === null; size += 1) {
    if (crewsOf({ pool, size }).some((roles) => lackingOf({ roles }).length === 0)) {
      crewSize = size;
    }
  }
  const failures: string[] = [];
  if (bestAlone > 0) {
    failures.push(
      `no single role holds ${LEAD_EVAL_COUPLED_NEEDS.join(', ')}: the best one lacks ${bestAlone}`,
    );
  }
  if (crewSize === null || crewSize > 1) {
    failures.push(
      `the smallest crew that covers the job is ${crewSize ?? `over ${MAX_CREW}`} agents`,
    );
  }
  return {
    failures,
    metrics: {
      refusals: bestAlone,
      turnsToFirstAgent: 1,
      handoffs: crewSize === null ? MAX_CREW : crewSize - 1,
    },
  };
};
