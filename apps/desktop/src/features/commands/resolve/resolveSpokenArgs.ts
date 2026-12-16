import type { ResolveArgs } from '../resolveArgs';
import type { ResolvedValue } from '../resolvedArgs';
import type { ObjectArgKind } from './objectArgKinds';
import { objectKindOf } from './objectKindOf';
import { resolveArg } from './resolveArg';

const CONTEXT_KINDS: ReadonlySet<ObjectArgKind> = new Set<ObjectArgKind>([
  'ask',
  'question',
  'lead',
]);

export const resolveSpokenArgs: ResolveArgs = async ({
  schema,
  raw,
  picked,
  outcomes,
  screen,
  risk,
  state,
  focus = [],
}) => {
  const request = { schema, raw, picked, outcomes, screen, risk, state, focus };
  const now = Date.now();
  const resolved: { [name: string]: ResolvedValue } = {};
  const fromEarlier: string[] = [];
  const entries = Object.entries(schema);
  const projectArgNames = entries
    .filter(([, spec]) => spec.kind === 'project')
    .map(([name]) => name);
  for (const [argName, spec] of entries) {
    const pickedValue = picked[argName];
    if (pickedValue !== undefined) {
      resolved[argName] = pickedValue;
      continue;
    }
    const given = raw[argName];
    const objectKind = objectKindOf({ kind: spec.kind });
    const rawValue =
      given === undefined && objectKind !== null && CONTEXT_KINDS.has(objectKind)
        ? { spoken: '' }
        : given;
    const screenValue =
      spec.kind === 'terminalTab' ? (screen.terminalTabId ?? null) : screen.sessionId;
    if (rawValue === undefined && spec.isScreenDefault === true && screenValue !== null) {
      resolved[argName] = screenValue;
      continue;
    }
    if (rawValue === undefined && spec.isOptional === true) {
      continue;
    }
    if (rawValue === undefined) {
      return { kind: 'notFound', reason: `A value for ${argName} is missing.` };
    }
    const result = resolveArg({
      argName,
      spec,
      raw: rawValue,
      request,
      resolved,
      projectArgNames,
      now,
    });
    if (result.kind !== 'value') {
      return result;
    }
    resolved[argName] = result.value;
    if (result.isFromEarlier === true) {
      fromEarlier.push(argName);
    }
  }
  return {
    kind: 'resolved',
    args: resolved,
    ...(fromEarlier.length > 0 ? { fromEarlier } : {}),
  };
};
