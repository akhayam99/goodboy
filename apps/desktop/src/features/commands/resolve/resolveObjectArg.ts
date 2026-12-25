import { brandId, type SessionId } from '@goodboy/types';
import { sessionProjectIdsOf } from '../../session/sessionProjectIdsOf';
import type { AppStore } from '../../../store/store';
import type { ObjectArgKind } from './objectArgKinds';
import type { RawArg, StepRef } from '../rawArgs';
import type { ResolveRequest } from '../resolveArgs';
import type { ResolvedArgs } from '../resolvedArgs';
import type { ArgResult } from './argResult';
import { candidateOf } from './candidateOf';
import { deixisOf } from './deixisOf';
import { entriesOf } from './entriesOf';
import { focusValueOf } from './focusValueOf';
import type { IndexEntry } from './indexEntry';
import { askEarlierOrScreen } from './askEarlierOrScreen';
import { kindNounOf } from './kindNounOf';
import { listedValueOf } from './listedValueOf';
import { outcomeValueOf } from './outcomeValueOf';
import { resolveEntryArg } from './resolveEntryArg';
import { GLOSS_ARG, resolveThingArg } from './resolveThingArg';
import { screenValueOf } from './screenValueOf';
import { tierDirectionOf, type TierDirection } from './tierDirectionOf';
import { withoutKindNounOf } from './withoutKindNounOf';
import { withoutPossessivesOf } from './withoutPossessivesOf';
import { withoutRelativeHeadOf } from './withoutRelativeHeadOf';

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
  readonly state: AppStore;
  readonly kind: ObjectArgKind;
  readonly entries: ReadonlyArray<IndexEntry>;
  readonly resolved: ResolvedArgs;
  readonly projectArgNames: ReadonlyArray<string>;
  readonly sessionId: string | null;
};

type ScopeOfParams = {
  readonly request: ResolveRequest;
  readonly resolved: ResolvedArgs;
  readonly kind: 'session' | 'agent';
};

type ContextParams = {
  readonly argName: string;
  readonly noun: string;
  readonly entries: ReadonlyArray<IndexEntry>;
};

type TierParams = ContextParams & {
  readonly direction: TierDirection;
};

const SESSION_SCOPED: ReadonlySet<ObjectArgKind> = new Set<ObjectArgKind>([
  'ask',
  'question',
  'lead',
  'reviewThread',
]);

const scopeValueOf = ({ request, resolved, kind }: ScopeOfParams): string | null => {
  const name = Object.entries(request.schema).find(([, spec]) => spec.kind === kind)?.[0];
  const value = name === undefined ? undefined : resolved[name];
  return typeof value === 'string' ? value : null;
};

const fromTier = ({ argName, noun, entries, direction }: TierParams): ArgResult => {
  const current = entries.find((entry) => entry.isCurrent === true);
  const currentRank = current?.rank;
  if (currentRank === undefined) {
    return fromContext({
      argName,
      noun,
      entries: entries.filter((entry) => entry.isCurrent !== true),
    });
  }
  const ahead = entries
    .filter((entry) =>
      direction === 'up'
        ? (entry.rank ?? currentRank) > currentRank
        : (entry.rank ?? currentRank) < currentRank,
    )
    .sort((a, b) =>
      direction === 'up' ? (b.rank ?? 0) - (a.rank ?? 0) : (a.rank ?? 0) - (b.rank ?? 0),
    );
  const only = ahead.length === 1 ? ahead[0] : undefined;
  if (only !== undefined) {
    return { kind: 'value', value: only.value };
  }
  if (ahead.length === 0) {
    return {
      kind: 'notFound',
      reason:
        direction === 'up'
          ? 'There is no stronger model than the one in use.'
          : 'There is no cheaper model than the one in use.',
    };
  }
  return {
    kind: 'clarify',
    argName,
    question: `Which ${noun}?`,
    candidates: ahead.slice(0, MAX_OPTIONS).map((entry) => candidateOf({ entry })),
  };
};

const fromContext = ({ argName, noun, entries }: ContextParams): ArgResult => {
  const live = entries.filter((entry) => entry.isLive !== false);
  const pool = live.length > 0 ? live : entries;
  const only = pool.length === 1 ? pool[0] : undefined;
  if (only !== undefined) {
    return { kind: 'value', value: only.value };
  }
  if (pool.length === 0) {
    return { kind: 'notFound', reason: `There is no ${noun} here.` };
  }
  return {
    kind: 'clarify',
    argName,
    question: `Which ${noun}?`,
    candidates: [...pool]
      .sort((a, b) => b.activityAt - a.activityAt)
      .slice(0, MAX_OPTIONS)
      .map((entry) => candidateOf({ entry })),
    ...(pool.length > MAX_OPTIONS ? { more: pool.length - MAX_OPTIONS } : {}),
  };
};

const MAX_OPTIONS = 3;
const NUMERIC_KINDS: ReadonlySet<ObjectArgKind> = new Set<ObjectArgKind>([
  'pullRequest',
  'session',
  'port',
]);

const scopedEntriesOf = ({
  state,
  kind,
  entries,
  resolved,
  projectArgNames,
  sessionId,
}: ScopeParams): ReadonlyArray<IndexEntry> => {
  if (SESSION_SCOPED.has(kind)) {
    return sessionId === null ? entries : entries.filter((entry) => entry.sessionId === sessionId);
  }
  if (kind !== 'script') {
    return entries;
  }
  const projectId = projectArgNames.map((name) => resolved[name]).find((value) => value != null);
  if (projectId !== undefined) {
    return entries.filter((entry) => entry.projectId === projectId);
  }
  if (sessionId === null) {
    return entries;
  }
  const mounted = new Set<string>(
    sessionProjectIdsOf({ state, sessionId: brandId<SessionId>({ value: sessionId }) }),
  );
  return entries.filter((entry) => entry.projectId !== null && mounted.has(entry.projectId));
};

type SpokenParams = {
  readonly raw: Exclude<RawArg, { readonly from: StepRef } | { readonly handle: string }>;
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
  if (typeof raw === 'object' && 'handle' in raw) {
    const entry = request.handles?.entryOf({ handle: raw.handle }) ?? null;
    return entry === null || entry.kind !== kind
      ? { kind: 'notFound', reason: `No ${noun} is named ${raw.handle}.` }
      : { kind: 'value', value: entry.value };
  }
  if (typeof raw === 'object' && 'from' in raw) {
    const step = Number(raw.from.slice('step'.length));
    const value = outcomeValueOf({ kind, outcome: request.outcomes[step - 1] ?? null, state, now });
    return value === null
      ? { kind: 'notFound', reason: `Step ${step} left no ${noun} to use.` }
      : { kind: 'value', value };
  }
  const said = spokenOf({ raw });
  const scopedTo = scopeValueOf({ request, resolved, kind: 'session' });
  const listed = listedValueOf({ kind, spoken: said, focus: request.focus ?? [], state, now });
  if (listed !== null) {
    return { kind: 'value', value: listed, isFromEarlier: true };
  }
  const entries = scopedEntriesOf({
    state,
    kind,
    entries: entriesOf({
      kind,
      state,
      now,
      choices,
      agentId: scopeValueOf({ request, resolved, kind: 'agent' }),
    }),
    resolved,
    projectArgNames,
    sessionId: scopedTo,
  });
  const { spoken, isNounOnly } = withoutKindNounOf({ spoken: said, kind, entries });
  if (spoken.trim() === '') {
    return fromContext({ argName, noun, entries });
  }
  const direction = kind === 'model' ? tierDirectionOf({ spoken }) : null;
  if (direction !== null) {
    return fromTier({ argName, noun, entries, direction });
  }
  const deixis = deixisOf({ spoken });
  const screenValue =
    deixis === null ? null : screenValueOf({ kind, state, screen: request.screen });
  if (deixis === 'screen' && screenValue !== null) {
    return { kind: 'value', value: screenValue };
  }
  if (deixis === 'outcome') {
    for (const outcome of [...request.outcomes].reverse()) {
      const value = outcomeValueOf({ kind, outcome, state, now });
      if (value !== null) {
        return { kind: 'value', value };
      }
    }
  }
  const earlier =
    deixis === null ? null : focusValueOf({ kind, focus: request.focus ?? [], state, now });
  if (earlier !== null) {
    const disagreement =
      request.risk === 'confirm' && screenValue !== null
        ? askEarlierOrScreen({ argName, noun, entries, earlier, screenValue })
        : null;
    return disagreement ?? { kind: 'value', value: earlier, isFromEarlier: true };
  }
  if (deixis === 'outcome' && screenValue !== null) {
    return { kind: 'value', value: screenValue };
  }
  if (deixis !== null && SESSION_SCOPED.has(kind) && scopedTo !== null) {
    return fromContext({ argName, noun, entries });
  }
  if (deixis !== null) {
    const here = request.screen.sessionId;
    const live = entries.filter((entry) => entry.isLive !== false);
    const pool = live.length > 0 ? live : entries;
    const local =
      deixis === 'screen' && here !== null ? pool.filter((entry) => entry.sessionId === here) : [];
    const only = local.length === 1 ? local[0] : undefined;
    if (only !== undefined) {
      return { kind: 'value', value: only.value };
    }
    const options = [...entries].sort((a, b) => b.activityAt - a.activityAt).slice(0, MAX_OPTIONS);
    return options.length === 0
      ? { kind: 'notFound', reason: `There is no ${noun} to pick from.` }
      : {
          kind: 'clarify',
          argName,
          question: `Which ${noun}?`,
          candidates: options.map((entry) => candidateOf({ entry })),
          ...(entries.length > options.length ? { more: entries.length - options.length } : {}),
        };
  }
  if (kind === 'thing') {
    return resolveThingArg({
      argName,
      spoken,
      gloss: request.raw[GLOSS_ARG],
      entries,
      risk: request.risk,
    });
  }
  const ranked = resolveEntryArg({
    argName,
    spoken: withoutPossessivesOf({ spoken: withoutRelativeHeadOf({ spoken }) }),
    noun,
    entries,
    risk: request.risk,
    isNumeric: NUMERIC_KINDS.has(kind),
  });
  const isMiss =
    ranked.kind === 'notFound' || (ranked.kind === 'clarify' && ranked.isNear === true);
  return isMiss && isNounOnly ? fromContext({ argName, noun, entries }) : ranked;
};
