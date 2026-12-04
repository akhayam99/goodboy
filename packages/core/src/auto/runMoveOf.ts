const SOLO_ROLES: ReadonlyArray<string> = ['implementer', 'docs', 'tester', 'ci-fixer'];

const NOT_OK_OUTCOMES: ReadonlyArray<string> = ['failed', 'blocked', 'timed_out'];

export const AUTO_LIGHT_DIFFICULTY = 'light';

export const AUTO_LIGHT_NOT_OK_LIMIT = 2;

export type RunMove = 'answer' | 'solo' | 'one' | 'several';

export type MoveDelegation = Readonly<{
  generation: number;
  role: string;
  outcome: string | null;
  request: Readonly<Record<string, unknown>>;
}>;

type LightWriterParams = {
  readonly role: string | null;
  readonly difficulty: string | null;
  readonly isPublishing: boolean;
};

export const isLightWriter = ({ role, difficulty, isPublishing }: LightWriterParams): boolean =>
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

export type RunMoveParams = {
  readonly delegations: ReadonlyArray<MoveDelegation>;
  readonly generation: number;
};

export const runMoveOf = ({ delegations, generation }: RunMoveParams): RunMove => {
  const own = delegations.filter((delegation) => delegation.generation === generation);
  const only = own[0];
  if (only === undefined) {
    return 'answer';
  }
  if (own.length > 1) {
    return 'several';
  }
  return isLightRequest({ delegation: only }) ? 'solo' : 'one';
};

export type MoveChild = Readonly<{
  role: string | null;
  difficulty: string | null;
  isPublishing: boolean;
  isRetry: boolean;
}>;

export type FloorRefusal = Readonly<{
  slot: number;
  message: string;
}>;

export type FloorRefusalsParams = {
  readonly children: ReadonlyArray<MoveChild>;
};

const LIGHT_BESIDE_MESSAGE =
  'This work is small: a light writer does it alone. Drop this agent and give the writer the files and the check in its task. Nothing was started';

const ONE_PLAN_MESSAGE =
  'One plan covers the whole work. Keep one planner and name each part in its task. Nothing was started';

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

export type NotOkRow = Readonly<{
  role: string;
  outcome: string | null;
  request: Readonly<Record<string, unknown>>;
}>;

export type SecondNotOkParams = {
  readonly lineage: ReadonlyArray<NotOkRow>;
};

export const isSecondNotOk = ({ lineage }: SecondNotOkParams): boolean =>
  lineage.some((row) => isLightRequest({ delegation: row })) &&
  lineage.filter((row) => row.outcome !== null && NOT_OK_OUTCOMES.includes(row.outcome)).length >=
    AUTO_LIGHT_NOT_OK_LIMIT;
