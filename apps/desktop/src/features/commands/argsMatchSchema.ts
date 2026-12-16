import type { ArgKind } from './argKind';
import type { ArgSpec } from './argSpec';
import type { ResolvedArgs, ResolvedValue } from './resolvedArgs';

type Params = {
  readonly schema: { readonly [name: string]: ArgSpec };
  readonly args: ResolvedArgs;
};

type ValueParams = {
  readonly spec: ArgSpec;
  readonly value: ResolvedValue | undefined;
};

type KindParams = {
  readonly kind: ArgKind;
  readonly value: ResolvedValue;
};

const NUMBER_KINDS: ReadonlySet<ArgKind> = new Set<ArgKind>(['number', 'money', 'port']);

const isKindMatch = ({ kind, value }: KindParams): boolean => {
  if (kind === 'pullRequest') {
    return typeof value === 'object' && typeof value.number === 'number' && value.repo !== '';
  }
  if (NUMBER_KINDS.has(kind)) {
    return typeof value === 'number' && Number.isFinite(value);
  }
  return typeof value === 'string' && value !== '';
};

const isValueMatch = ({ spec, value }: ValueParams): boolean => {
  if (value === undefined && spec.isOptional === true) {
    return true;
  }
  if (value === undefined || !isKindMatch({ kind: spec.kind, value })) {
    return false;
  }
  if (spec.choices === undefined) {
    return true;
  }
  return typeof value === 'string' && spec.choices.includes(value);
};

export const argsMatchSchema = ({ schema, args }: Params): boolean =>
  Object.entries(schema).every(([name, spec]) => isValueMatch({ spec, value: args[name] }));
