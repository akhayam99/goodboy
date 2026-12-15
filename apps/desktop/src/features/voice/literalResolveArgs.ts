import type { ResolveArgs } from '../commands/resolveArgs';
import type { ResolvedArgs } from '../commands/resolvedArgs';

export const literalResolveArgs: ResolveArgs = async ({ schema, raw, picked, screen }) => {
  const args: Record<string, ResolvedArgs[string]> = {};
  for (const name of Object.keys(schema)) {
    const chosen = picked[name];
    const value = raw[name];
    if (chosen !== undefined) {
      args[name] = chosen;
      continue;
    }
    if (typeof value === 'string' || typeof value === 'number') {
      args[name] = value;
      continue;
    }
    if (
      value !== undefined &&
      'spoken' in value &&
      value.spoken === 'this' &&
      screen.sessionId !== null
    ) {
      args[name] = screen.sessionId;
      continue;
    }
    return { kind: 'notFound', reason: "I can't match that name yet." };
  }
  return { kind: 'resolved', args };
};
