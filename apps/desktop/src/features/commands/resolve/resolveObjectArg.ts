import type { ObjectArgKind } from './objectArgKinds';
import type { RawArg, StepRef } from '../rawArgs';
import type { ResolveRequest } from '../resolveArgs';
import type { ResolvedArgs } from '../resolvedArgs';
import type { ArgResult } from './argResult';
import { candidateOf } from './candidateOf';
import { deixisOf } from './deixisOf';
import { entriesOf } from './entriesOf';
import type { IndexEntry } from './indexEntry';
import { kindNounOf } from './kindNounOf';
import { outcomeValueOf } from './outcomeValueOf';
import { resolveEntryArg } from './resolveEntryArg';
import { screenValueOf } from './screenValueOf';

type Params = {
  readonly argName: string;
  readonly kind: ObjectArgKind;
  readonly choices: ReadonlyArray<string>;
  readonly raw: RawArg;
  readonly request: ResolveRequest;
  readonly resolved: ResolvedArgs;
  readonly projectArgNames: ReadonlyArray<string>;
  readonly now: number;
};

type ScopeParams = {
  readonly kind: ObjectArgKind;
  readonly entries: ReadonlyArray<IndexEntry>;
  readonly resolved: ResolvedArgs;
  readonly projectArgNames: ReadonlyArray<string>;
};

const MAX_OPTIONS = 3;
const NUMERIC_KINDS: ReadonlySet<ObjectArgKind> = new Set<ObjectArgKind>([
  'pullRequest',
  'session',
]);

const scopedEntriesOf = ({
  kind,
  entries,
  resolved,
  projectArgNames,
}: ScopeParams): ReadonlyArray<IndexEntry> => {
  if (kind !== 'script') {
    return entries;
  }
  const projectId = projectArgNames.map((name) => resolved[name]).find((value) => value != null);
  return projectId === undefined
    ? entries
    : entries.filter((entry) => entry.projectId === projectId);
};

type SpokenParams = {
  readonly raw: Exclude<RawArg, { readonly from: StepRef }>;
};

const spokenOf = ({ raw }: SpokenParams): string =>
  typeof raw === 'object' ? raw.spoken : String(raw);

export const resolveObjectArg = ({
  argName,
  kind,
  choices,
  raw,
  request,
  resolved,
  projectArgNames,
  now,
}: Params): ArgResult => {
  const state = request.state;
  const noun = kindNounOf({ kind });
  if (typeof raw === 'object' && 'from' in raw) {
    const step = Number(raw.from.slice('step'.length));
    const value = outcomeValueOf({ kind, outcome: request.outcomes[step - 1] ?? null, state, now });
    return value === null
      ? { kind: 'notFound', reason: `Step ${step} left no ${noun} to use.` }
      : { kind: 'value', value };
  }
  const spoken = spokenOf({ raw });
  const entries = scopedEntriesOf({
    kind,
    entries: entriesOf({ kind, state, now, choices }),
    resolved,
    projectArgNames,
  });
  const deixis = deixisOf({ spoken });
  if (deixis === 'screen') {
    const value = screenValueOf({ kind, state, screen: request.screen });
    if (value !== null) {
      return { kind: 'value', value };
    }
  }
  if (deixis === 'outcome') {
    for (const outcome of [...request.outcomes].reverse()) {
      const value = outcomeValueOf({ kind, outcome, state, now });
      if (value !== null) {
        return { kind: 'value', value };
      }
    }
  }
  if (deixis !== null) {
    const options = [...entries].sort((a, b) => b.activityAt - a.activityAt).slice(0, MAX_OPTIONS);
    return options.length === 0
      ? { kind: 'notFound', reason: `There is no ${noun} to pick from.` }
      : {
          kind: 'clarify',
          argName,
          question: `Which ${noun}?`,
          candidates: options.map((entry) => candidateOf({ entry })),
        };
  }
  return resolveEntryArg({
    argName,
    spoken,
    noun,
    entries,
    risk: request.risk,
    isNumeric: NUMERIC_KINDS.has(kind),
  });
};
