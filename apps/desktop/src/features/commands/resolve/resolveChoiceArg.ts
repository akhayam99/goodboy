import type { ArgKind } from '../argKind';
import type { RawArg } from '../rawArgs';
import type { ResolveRequest } from '../resolveArgs';
import type { ArgResult } from './argResult';
import { choiceEntries } from './entries/choiceEntries';
import { namedChoiceOf } from './namedChoiceOf';
import { resolveEntryArg } from './resolveEntryArg';

type Params = {
  readonly argName: string;
  readonly kind: ArgKind;
  readonly choices: ReadonlyArray<string>;
  readonly raw: RawArg;
  readonly request: ResolveRequest;
};

export const resolveChoiceArg = ({ argName, kind, choices, raw, request }: Params): ArgResult => {
  if (typeof raw === 'object' && 'from' in raw) {
    return { kind: 'notFound', reason: `A step can't hand over a ${kind}.` };
  }
  if (typeof raw === 'object' && 'handle' in raw) {
    return { kind: 'notFound', reason: `A handle can't stand for a ${kind}.` };
  }
  const spoken = typeof raw === 'object' ? raw.spoken : String(raw);
  const exact = choices.find((choice) => choice === spoken.trim());
  if (exact !== undefined) {
    return { kind: 'value', value: exact };
  }
  const entries = choiceEntries({ choices });
  const result = resolveEntryArg({
    argName,
    spoken,
    noun: kind === 'choice' ? 'option' : kind,
    entries,
    risk: request.risk,
    isNumeric: false,
  });
  const named = result.kind === 'notFound' ? namedChoiceOf({ spoken, entries }) : null;
  return named === null ? result : { kind: 'value', value: named.value };
};
