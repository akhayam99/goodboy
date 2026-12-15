import type { ResolveArgs } from '../resolveArgs';
import type { ResolvedValue } from '../resolvedArgs';
import { resolveArg } from './resolveArg';

export const resolveSpokenArgs: ResolveArgs = async ({
  schema,
  raw,
  picked,
  outcomes,
  screen,
  risk,
  state,
}) => {
  const request = { schema, raw, picked, outcomes, screen, risk, state };
  const now = Date.now();
  const resolved: { [name: string]: ResolvedValue } = {};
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
    const rawValue = raw[argName];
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
  }
  return { kind: 'resolved', args: resolved };
};
