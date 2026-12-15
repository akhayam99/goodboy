import type { Candidate } from '../../features/commands/plan';
import type {
  ResolveArgs,
  ResolveRequest,
  ResolveResult,
} from '../../features/commands/resolveArgs';
import type { ResolvedArgs, ResolvedValue } from '../../features/commands/resolvedArgs';

type Ambiguity = {
  readonly question: string;
  readonly candidates: ReadonlyArray<Candidate>;
};

type Params = {
  readonly names: { readonly [spoken: string]: ResolvedValue };
  readonly ambiguous?: { readonly [spoken: string]: Ambiguity };
};

type OneParams = Params & {
  readonly request: ResolveRequest;
  readonly argName: string;
};

const oneOf = ({
  names,
  ambiguous = {},
  request,
  argName,
}: OneParams): ResolveResult | ResolvedValue => {
  const picked = request.picked[argName];
  if (picked !== undefined) {
    return picked;
  }
  const raw = request.raw[argName];
  if (raw === undefined) {
    return { kind: 'notFound', reason: `No value for ${argName}.` };
  }
  if (typeof raw === 'string' || typeof raw === 'number') {
    return raw;
  }
  if ('spoken' in raw) {
    if (raw.spoken === 'this' && request.screen.sessionId !== null) {
      return request.screen.sessionId;
    }
    const ambiguity = ambiguous[raw.spoken];
    if (ambiguity !== undefined) {
      return { kind: 'clarify', argName, ...ambiguity };
    }
    return names[raw.spoken] ?? { kind: 'notFound', reason: `I can't find ${raw.spoken}.` };
  }
  const from = Number(raw.from.slice('step'.length));
  const kind = request.schema[argName]?.kind;
  const touched = request.outcomes[from]?.isOk === true ? request.outcomes[from] : null;
  const found = touched?.isOk === true ? touched.touched.find((id) => id.kind === kind) : undefined;
  return found === undefined
    ? { kind: 'notFound', reason: `Step ${from} left nothing to use.` }
    : found.id;
};

export const resolveArgsDouble =
  ({ names, ambiguous }: Params): ResolveArgs =>
  async (request) => {
    const args: { [name: string]: ResolvedValue } = {};
    for (const argName of Object.keys(request.schema)) {
      if (
        request.raw[argName] === undefined &&
        request.picked[argName] === undefined &&
        request.schema[argName]?.isOptional === true
      ) {
        continue;
      }
      const one = oneOf({ names, ambiguous, request, argName });
      if (typeof one === 'object' && 'kind' in one) {
        return one;
      }
      args[argName] = one;
    }
    const resolved: ResolvedArgs = args;
    return { kind: 'resolved', args: resolved };
  };
