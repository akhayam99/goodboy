import { isDeclaredNotOk } from './isDeclaredNotOk';
import { isSmallChange } from './isSmallChange';

const SOLO_ROLES: ReadonlyArray<string> = ['implementer', 'docs', 'tester', 'ci-fixer'];

const NOT_OK_OUTCOMES: ReadonlyArray<string> = ['failed', 'blocked', 'timed_out'];

const AUTO_LIGHT_DIFFICULTY = 'light';

const AUTO_LIGHT_NOT_OK_LIMIT = 2;

type LeadMove = 'answer' | 'solo' | 'one' | 'several';

export type MoveDelegation = Readonly<{
  id: string;
  generation: number;
  batchId: string;
  retryOf: string | null;
  state: string;
  createdAt: number;
  settledAt: number | null;
  role: string;
  outcome: string | null;
  request: Readonly<Record<string, unknown>>;
  result?: unknown;
}>;

type LightWriterParams = {
  readonly role: string | null;
  readonly difficulty: string | null;
  readonly isPublishing: boolean;
};

const isLightWriter = ({ role, difficulty, isPublishing }: LightWriterParams): boolean =>
  role !== null &&
  SOLO_ROLES.includes(role) &&
  difficulty === AUTO_LIGHT_DIFFICULTY &&
  !isPublishing;

type LightRequestParams = {
  readonly delegation: Pick<MoveDelegation, 'role' | 'request'>;
};

const isLightRequest = ({ delegation }: LightRequestParams): boolean => {
  const difficulty = delegation.request['difficulty'];
  return isLightWriter({
    role: delegation.role,
    difficulty: typeof difficulty === 'string' ? difficulty : null,
    isPublishing: delegation.request['publish'] !== undefined,
  });
};

type ChainParams = {
  readonly latest: MoveDelegation;
  readonly rows: ReadonlyArray<MoveDelegation>;
};

const chainOf = ({ latest, rows }: ChainParams): ReadonlyArray<MoveDelegation> => {
  const byId = new Map(rows.map((row) => [row.id, row]));
  const chain: MoveDelegation[] = [latest];
  let parent = latest.retryOf === null ? undefined : byId.get(latest.retryOf);
  while (parent !== undefined && !chain.includes(parent)) {
    chain.push(parent);
    parent = parent.retryOf === null ? undefined : byId.get(parent.retryOf);
  }
  return chain;
};

type RunMoveParams = {
  readonly delegations: ReadonlyArray<MoveDelegation>;
  readonly generation: number;
  readonly userAt: number;
};

type PlannedParams = {
  readonly row: MoveDelegation;
};

const isPlanned = ({ row }: PlannedParams): boolean =>
  row.request['planRevision'] !== undefined ||
  (Array.isArray(row.request['artifactIds']) && row.request['artifactIds'].length > 0);

export const runMoveOf = ({ delegations, generation, userAt }: RunMoveParams): LeadMove => {
  const own = delegations.filter((delegation) => delegation.generation === generation);
  const latest = own[own.length - 1];
  if (latest === undefined) {
    return 'answer';
  }
  const chain = chainOf({ latest, rows: own });
  const others = own.filter((row) => !chain.includes(row));
  const batches = new Set(chain.map((row) => row.batchId));
  const started = Math.min(...chain.map((row) => row.createdAt));
  const isAlone =
    started >= userAt &&
    others.every(
      (row) =>
        row.createdAt < userAt &&
        row.state === 'settled' &&
        row.settledAt !== null &&
        row.settledAt <= started &&
        !batches.has(row.batchId),
    );
  const isSmall =
    SOLO_ROLES.includes(latest.role) &&
    chain.every(
      (row) =>
        row.request['publish'] === undefined && row.request['more'] !== true && !isPlanned({ row }),
    ) &&
    isSmallChange({ result: latest.result });
  if (isAlone && isSmall) {
    return 'solo';
  }
  return others.length === 0 ? 'one' : 'several';
};

type MoveChild = Readonly<{
  role: string | null;
  difficulty: string | null;
  isPublishing: boolean;
  isRetry: boolean;
}>;

type FloorRefusal = Readonly<{
  slot: number;
  message: string;
}>;

type FloorRefusalsParams = {
  readonly children: ReadonlyArray<MoveChild>;
};

const LIGHT_BESIDE_MESSAGE =
  'This work needs fewer agents: a light writer does a small change alone. Drop this agent and give the writer the files and the check in its task. It was started anyway.';

const ONE_PLAN_MESSAGE =
  'One plan covers the whole work. Keep one planner and name each part in its task. It was started anyway.';

export const floorRefusalsOf = ({ children }: FloorRefusalsParams): ReadonlyArray<FloorRefusal> => {
  const hasLightWriter = children.some((child) => !child.isRetry && isLightWriter(child));
  const refusals: FloorRefusal[] = [];
  let planners = 0;
  for (const [slot, child] of children.entries()) {
    if (child.isRetry) {
      continue;
    }
    if (hasLightWriter && (child.role === 'planner' || child.role === 'reviewer')) {
      refusals.push({ slot, message: LIGHT_BESIDE_MESSAGE });
      continue;
    }
    if (child.role === 'planner') {
      planners += 1;
      if (planners > 1) {
        refusals.push({ slot, message: ONE_PLAN_MESSAGE });
      }
    }
  }
  return refusals;
};

type NotOkRow = Readonly<{
  role: string;
  outcome: string | null;
  request: Readonly<Record<string, unknown>>;
  result?: unknown;
}>;

type NotOkParams = {
  readonly row: NotOkRow;
};

const isNotOkRow = ({ row }: NotOkParams): boolean => {
  if (row.outcome === null) {
    return false;
  }
  if (NOT_OK_OUTCOMES.includes(row.outcome)) {
    return true;
  }
  return row.outcome === 'completed' && isDeclaredNotOk({ result: row.result });
};

type SecondNotOkParams = {
  readonly lineage: ReadonlyArray<NotOkRow>;
};

export const isSecondNotOk = ({ lineage }: SecondNotOkParams): boolean =>
  lineage.some((row) => isLightRequest({ delegation: row })) &&
  lineage.filter((row) => isNotOkRow({ row })).length >= AUTO_LIGHT_NOT_OK_LIMIT;
