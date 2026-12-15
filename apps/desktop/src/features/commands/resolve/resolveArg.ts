import type { ArgSpec } from '../argSpec';
import type { RawArg } from '../rawArgs';
import type { ResolveRequest } from '../resolveArgs';
import type { ResolvedArgs } from '../resolvedArgs';
import type { ArgResult } from './argResult';
import { objectKindOf } from './objectKindOf';
import { resolveChoiceArg } from './resolveChoiceArg';
import { resolveObjectArg } from './resolveObjectArg';
import { resolveScalarArg } from './resolveScalarArg';
import { scalarKindOf } from './scalarKindOf';

type Params = {
  readonly argName: string;
  readonly spec: ArgSpec;
  readonly raw: RawArg;
  readonly request: ResolveRequest;
  readonly resolved: ResolvedArgs;
  readonly projectArgNames: ReadonlyArray<string>;
  readonly now: number;
};

export const resolveArg = ({
  argName,
  spec,
  raw,
  request,
  resolved,
  projectArgNames,
  now,
}: Params): ArgResult => {
  const choices = spec.choices ?? [];
  if (choices.length > 0) {
    return resolveChoiceArg({ argName, kind: spec.kind, choices, raw, request });
  }
  const objectKind = objectKindOf({ kind: spec.kind });
  if (objectKind !== null) {
    return resolveObjectArg({
      argName,
      kind: objectKind,
      choices,
      raw,
      request,
      resolved,
      projectArgNames,
      now,
    });
  }
  const scalarKind = scalarKindOf({ kind: spec.kind });
  return scalarKind === null
    ? { kind: 'notFound', reason: `Can't read a ${spec.kind} here.` }
    : resolveScalarArg({ kind: scalarKind, raw });
};
