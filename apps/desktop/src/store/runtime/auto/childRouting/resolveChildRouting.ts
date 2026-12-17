import { isAutoChildProvider } from '@goodboy/core/auto';
import {
  orchestratorModelPool,
  parseWorkflowRoutingProposal,
  type WorkflowRoutingAvailabilitySnapshot,
  type WorkflowRoutingProposalParseOutcome,
  type WorkflowRoutingResolution,
} from '@goodboy/core/orchestrator';
import {
  bestCandidate,
  buildCandidates,
  catalogModelForId,
  checkPick,
  providersAtLimit,
  readHeadroom,
  resolveWeight,
  weightClassOf,
  weightOfDifficulty,
  type Candidate,
  type CandidateList,
  type CheckedPick,
  type HeadroomMap,
} from '@goodboy/core/providers';
import type { ProviderAgentTurns } from '@goodboy/db';
import {
  DEFAULT_WORKFLOW_RULES,
  isEffortLevel,
  PROVIDER_IDS,
  type CatalogModel,
  type EffortLevel,
  type ProviderId,
  type Session,
  type WorkspaceId,
} from '@goodboy/types';
import { type WeightClass } from '@goodboy/types/weights';
import { autoChildPool } from '../../../../features/auto/autoChildPool';
import { autoRoutableProviders } from '../../../../features/providers/autoRoutableProviders';
import { workflowAvailabilitySnapshot } from '../../../../features/workflows/workflowAvailabilitySnapshot';
import type { AppStore } from '../../../store';
import { selectResolvedSettings } from '../../../slices/overrides/selectResolvedSettings';
import { workspacePolicyAvailability } from '../../../slices/providerLimits/workspacePolicyAvailability';
import { sessionById } from '../../../slices/sessions/sessionIndex';
import { selectBlockedModels } from '../../../slices/providers/selectBlockedModels';
import { selectNoAccessModels } from '../../../slices/providers/selectNoAccessModels';
import { hiddenWithoutRefused } from './hiddenWithoutRefused';
import { atLimitAfterRuns } from '../../models/atLimitAfterRuns';
import { isSameModelRef } from './isSameModelRef';
import { resolveProposedRouting } from '../../../slices/workflows/resolveProposedRouting';
import { readProviderAgentTurns } from '../../models/readProviderAgentTurns';
import { selectCandidateInputs } from '../../models/selectCandidateInputs';
import type { RoutingOutcome, RoutingProposalFate, RoutingRequest } from '../ports';
import { agentLockWait } from './agentLockWait';
import { childRoutingReason } from './childRoutingReason';
import { childRoutingRefusal } from './childRoutingRefusal';
import { namedModelFieldsOf } from './namedModelFieldsOf';
import { namedModelRefusalOf } from './namedModelRefusalOf';

export type ResolveChildRoutingParams = Readonly<{
  state: AppStore;
  request: RoutingRequest;
  nowMs: number;
  turns?: ReadonlyArray<ProviderAgentTurns>;
}>;

const BLOCKED_NO_SESSION: RoutingOutcome = {
  kind: 'blocked',
  code: 'no_provider',
  message: 'The conversation this belongs to is not open.',
};

type ProviderOfParams = {
  readonly value: string;
};

const childProviderOf = ({ value }: ProviderOfParams): ProviderId =>
  PROVIDER_IDS.find((candidate) => candidate === value) ?? 'anthropic';

type ScopeParams = {
  readonly state: AppStore;
  readonly request: RoutingRequest;
  readonly session: Session;
  readonly nowMs: number;
  readonly turns: ReadonlyArray<ProviderAgentTurns>;
};

type RefusalParams = Readonly<{
  weight?: WeightClass;
  offer?: WeightClass | null;
}>;

type Scope = Readonly<{
  availability: WorkflowRoutingAvailabilitySnapshot;
  defaultProvider: ProviderId;
  refusal: (params: RefusalParams) => RoutingOutcome;
}>;

type HeadroomParams = {
  readonly state: AppStore;
  readonly workspaceId: WorkspaceId;
  readonly nowMs: number;
};

const leadHeadroom = ({ state, workspaceId, nowMs }: HeadroomParams): HeadroomMap | null => {
  const overrides = state.workspaceOverrides?.[workspaceId];
  const isSpreadOn =
    overrides?.workflowRules?.spreadByHeadroom ?? DEFAULT_WORKFLOW_RULES.spreadByHeadroom;
  if (!isSpreadOn) {
    return null;
  }
  return readHeadroom({
    limits: state.providerLimits ?? {},
    policy: overrides?.providerPool ?? null,
    nowMs,
  }).headroom;
};

const scopeOf = ({ state, request, session, nowMs, turns }: ScopeParams): Scope => {
  const hidden = selectBlockedModels({ state, nowMs });
  const workspacePolicy = workspacePolicyAvailability({
    state,
    sessionId: request.sessionId,
    nowMs,
  });
  const policyAtLimit = atLimitAfterRuns({ state, atLimit: workspacePolicy.atLimit, turns });
  const atLimit = atLimitAfterRuns({
    state,
    atLimit: providersAtLimit({ limits: state.providerLimits ?? {}, nowMs }),
    turns,
  });
  const pool = autoChildPool({
    sessions: state.sessions,
    sessionId: request.sessionId,
    policy: workspacePolicy.policy,
    role: request.role,
  });
  const headroom = leadHeadroom({ state, workspaceId: session.workspaceId, nowMs });
  const availability = workflowAvailabilitySnapshot({
    providers: state.providers ?? [],
    cooldowns: state.providerCooldowns ?? {},
    alerts: state.budgetAlerts ?? [],
    hidden,
    sessionId: request.sessionId,
    isRunBudgetBlocked: false,
    nowMs,
    ...workspacePolicy,
    atLimit: policyAtLimit,
    providerPool: pool,
    headroom,
  });
  return {
    availability,
    defaultProvider: childProviderOf({
      value: session.providerOverride ?? session.providerPreference.defaultProvider,
    }),
    refusal: ({ weight, offer }: RefusalParams) => ({
      kind: 'blocked',
      code: 'no_provider',
      message: childRoutingRefusal({
        role: request.role,
        connected: autoRoutableProviders({ providers: state.providers ?? [] }),
        pool,
        availability,
        menu: orchestratorModelPool({ availability, hidden }),
        cooldowns: state.providerCooldowns ?? {},
        atLimit,
        limits: state.providerLimits ?? {},
        hidden: hiddenWithoutRefused({
          blocked: hidden,
          refused: selectNoAccessModels({ state, nowMs }),
        }),
        refused: selectNoAccessModels({ state, nowMs }),
        nowMs,
        ...(weight !== undefined && { weight }),
        ...(offer !== undefined && { offer }),
      }),
    }),
  };
};

type DecisionParams = {
  readonly decision: Extract<WorkflowRoutingResolution, { kind: 'ready' }>['decision'];
  readonly isAgent: boolean;
};

const readyOfDecision = ({ decision, isAgent }: DecisionParams): RoutingOutcome => ({
  kind: 'ready',
  provider: decision.selected.provider,
  model: decision.selected.model,
  effort: decision.selected.effort ?? null,
  reason: decision.reason,
  proposal: 'none',
  source: isAgent ? 'lock' : 'pin',
  cause: null,
  candidates: [],
});

type LockedParams = Omit<ScopeParams, 'turns'> & {
  readonly scope: Scope;
};

const resolveLocked = ({ state, request, session, nowMs, scope }: LockedParams): RoutingOutcome => {
  const agentLock =
    request.agentLock == null
      ? null
      : { version: 1 as const, pick: request.agentLock, origin: 'legacy' as const };
  const { resolution } = resolveProposedRouting({
    state,
    sessionId: request.sessionId,
    session,
    role: request.role,
    fields: request.fields,
    isModelPickEnabled: false,
    promptText: request.promptText,
    emittingProvider: scope.defaultProvider,
    defaultProvider: scope.defaultProvider,
    modelMenu: [],
    roleModels: selectResolvedSettings({ state, sessionId: request.sessionId })?.roleModels ?? null,
    providerPool: null,
    availability: scope.availability,
    stepLock: request.stepLock ?? null,
    agentLock,
  });
  if (resolution.kind === 'blocked') {
    if (agentLock === null) {
      return scope.refusal({});
    }
    return {
      kind: 'blocked',
      code: 'no_provider',
      message: agentLockWait({
        pick: agentLock.pick,
        cooldowns: state.providerCooldowns ?? {},
        reason: resolution.reason,
        nowMs,
      }),
    };
  }
  return readyOfDecision({ decision: resolution.decision, isAgent: agentLock !== null });
};

type ProfileParams = {
  readonly parsed: WorkflowRoutingProposalParseOutcome;
};

const difficultyOf = ({ parsed }: ProfileParams) =>
  parsed.kind === 'valid' ? parsed.proposal.profile.difficulty : parsed.profile.difficulty;

type CheckParams = {
  readonly list: CandidateList;
  readonly parsed: Extract<WorkflowRoutingProposalParseOutcome, { kind: 'valid' }>;
};

type Checked = Readonly<{
  checked: CheckedPick;
  isEffortDropped: boolean;
}>;

type ProviderCauseParams = {
  readonly list: CandidateList;
  readonly checked: CheckedPick;
  readonly provider: ProviderId;
};

const withProviderCause = ({ list, checked, provider }: ProviderCauseParams): CheckedPick => {
  if (checked.kind !== 'moved' || checked.cause !== 'not-listed') {
    return checked;
  }
  const struck = list.rows.find((row) => row.provider === provider && row.cause !== null);
  return struck?.cause == null ? checked : { ...checked, cause: struck.cause };
};

const checkLeadPick = ({ list, parsed }: CheckParams): Checked => {
  const pick = parsed.proposal.pick;
  const checked = withProviderCause({
    list,
    checked: checkPick({ list, pick }),
    provider: pick.provider,
  });
  if (checked.kind === 'kept' || pick.effort === null) {
    return { checked, isEffortDropped: false };
  }
  const withoutEffort = checkPick({ list, pick: { ...pick, effort: null } });
  return withoutEffort.kind === 'kept'
    ? { checked: withoutEffort, isEffortDropped: true }
    : { checked, isEffortDropped: false };
};

type ReadyParams = {
  readonly candidate: Candidate;
  readonly list: CandidateList;
  readonly reason: string;
  readonly proposal: RoutingProposalFate;
  readonly source: NonNullable<Extract<RoutingOutcome, { kind: 'ready' }>['source']>;
  readonly cause: Extract<CheckedPick, { kind: 'moved' }>['cause'] | null;
  readonly ignoredEffort?: string;
};

const readyOf = ({
  candidate,
  list,
  reason,
  proposal,
  source,
  cause,
  ignoredEffort,
}: ReadyParams): RoutingOutcome => ({
  kind: 'ready',
  provider: candidate.provider,
  model: candidate.model,
  effort: candidate.effort,
  reason,
  proposal,
  source,
  cause,
  candidates: list.rows,
  ...(candidate.weight != null && {
    weight: candidate.weight,
    effortAsked: candidate.effortAsked ?? null,
  }),
  ...(ignoredEffort !== undefined && { effortIgnored: ignoredEffort }),
});

type InvalidParams = {
  readonly list: CandidateList;
};

const invalidPick = ({ list }: InvalidParams): CheckedPick => {
  const best = bestCandidate({ list });
  return best === null
    ? { kind: 'refused', cause: 'unknown-model' }
    : { kind: 'moved', cause: 'unknown-model', candidate: best };
};

type PickedParams = {
  readonly request: RoutingRequest;
  readonly list: CandidateList;
  readonly parsed: Exclude<WorkflowRoutingProposalParseOutcome, { kind: 'missing' }>;
  readonly scope: Scope;
  readonly weight: WeightClass;
};

const resolvePicked = ({ request, list, parsed, scope, weight }: PickedParams): RoutingOutcome => {
  const { checked, isEffortDropped } =
    parsed.kind === 'valid'
      ? checkLeadPick({ list, parsed })
      : { checked: invalidPick({ list }), isEffortDropped: false };
  if (checked.kind === 'refused') {
    return { ...scope.refusal({ weight, offer: null }), cause: checked.cause };
  }
  if (checked.kind === 'kept') {
    const reason =
      typeof request.fields.modelReason === 'string' && parsed.kind === 'valid'
        ? parsed.proposal.reason
        : null;
    return readyOf({
      candidate: checked.candidate,
      list,
      reason: childRoutingReason({
        why: { kind: 'lead', candidate: checked.candidate, leadReason: reason },
      }),
      proposal: isEffortDropped ? 'adjusted' : 'kept',
      source: 'lead',
      cause: null,
    });
  }
  const asked =
    parsed.kind === 'valid'
      ? { provider: parsed.proposal.pick.provider, model: parsed.proposal.pick.model }
      : { provider: parsed.requested.provider ?? '', model: parsed.requested.model ?? '' };
  const isNoted =
    checked.cause === 'no-access' &&
    (request.notedNoAccess ?? []).some((noted) => isSameModelRef({ left: noted, right: asked }));
  return readyOf({
    candidate: checked.candidate,
    list,
    reason: childRoutingReason({
      why: isNoted
        ? { kind: 'rule', candidate: checked.candidate, list }
        : { kind: 'fallback', candidate: checked.candidate, list, cause: checked.cause, asked },
    }),
    proposal: 'replaced',
    source: 'fallback',
    cause: checked.cause,
  });
};

type TextParams = {
  readonly value: unknown;
};

const isText = ({ value }: TextParams): boolean => typeof value === 'string' && value.trim() !== '';

type NamedParams = {
  readonly request: RoutingRequest;
};

const isModelNamed = ({ request }: NamedParams): boolean =>
  isText({ value: request.fields.provider }) || isText({ value: request.fields.model });

type AskedEffortParams = {
  readonly value: unknown;
};

type AskedEffort = Readonly<{
  effort: EffortLevel | null;
  ignored?: string;
}>;

const askedEffortOf = ({ value }: AskedEffortParams): AskedEffort => {
  if (typeof value !== 'string' || value.trim() === '') {
    return { effort: null };
  }
  const text = value.trim().toLowerCase();
  return isEffortLevel(text) ? { effort: text } : { effort: null, ignored: value.trim() };
};

const DEFAULT_WEIGHT: WeightClass = 'standard';

type NamedModelParams = {
  readonly request: RoutingRequest;
  readonly parsed: WorkflowRoutingProposalParseOutcome;
};

const namedCatalogModelOf = ({ request, parsed }: NamedModelParams): CatalogModel | null => {
  if (request.isModelNamed !== true || parsed.kind !== 'valid') {
    return null;
  }
  return catalogModelForId({
    provider: parsed.proposal.pick.provider,
    modelId: parsed.proposal.pick.model,
  });
};

type WeightedParams = {
  readonly state: AppStore;
  readonly request: RoutingRequest;
  readonly scope: Scope;
  readonly nowMs: number;
  readonly turns: ReadonlyArray<ProviderAgentTurns>;
};

const resolveWeighted = ({
  state,
  request,
  scope,
  nowMs,
  turns,
}: WeightedParams): RoutingOutcome => {
  const isNamed = isModelNamed({ request });
  const parsed = parseWorkflowRoutingProposal({
    fields: isNamed ? request.fields : { ...request.fields, effort: undefined },
    emittingProvider: scope.defaultProvider,
  });
  const inputs = selectCandidateInputs({
    state,
    sessionId: request.sessionId,
    nowMs,
    turns,
  });
  const named = namedCatalogModelOf({ request, parsed });
  const weight =
    named === null
      ? (weightOfDifficulty({ difficulty: difficultyOf({ parsed }) }) ?? DEFAULT_WEIGHT)
      : weightClassOf({ model: named, overrides: inputs.modelWeights ?? null });
  const need = {
    role: request.role,
    scope: 'helper',
    writerFamily: request.writerFamily ?? null,
    failedStarts: request.failedStarts ?? null,
  } as const;
  if (parsed.kind === 'missing') {
    const { effort, ignored } = askedEffortOf({ value: request.fields.effort });
    const ignoredEffort = request.ignoredEffort ?? ignored;
    const resolution = resolveWeight({ inputs, need, weight, effort });
    if (resolution.kind === 'refused') {
      return scope.refusal({ weight, offer: resolution.offer });
    }
    return readyOf({
      candidate: resolution.candidate,
      list: resolution.list,
      reason: childRoutingReason({
        why: {
          kind: 'rule',
          candidate: resolution.candidate,
          list: resolution.list,
          ...(ignoredEffort !== undefined && { ignoredEffort }),
        },
      }),
      proposal: resolution.isEffortClamped ? 'adjusted' : 'kept',
      source: 'rule',
      cause: null,
      ...(ignoredEffort !== undefined && { ignoredEffort }),
    });
  }
  const list = buildCandidates({
    inputs,
    need: {
      ...need,
      size: null,
      weight,
      effort: parsed.kind === 'valid' ? parsed.proposal.pick.effort : null,
      ...(named !== null && { pinKey: named.key }),
    },
  });
  return resolvePicked({ request, list, parsed, scope, weight });
};

export const resolveChildRouting = async ({
  state,
  request: given,
  nowMs,
  turns,
}: ResolveChildRoutingParams): Promise<RoutingOutcome> => {
  const openSession = sessionById(state.sessions, given.sessionId);
  const request = namedModelFieldsOf({
    request: given,
    providers: autoRoutableProviders({ providers: state.providers ?? [] }),
    defaultProvider:
      openSession === undefined
        ? null
        : childProviderOf({
            value: openSession.providerOverride ?? openSession.providerPreference.defaultProvider,
          }),
  });
  if (request.isModelNamed === true && request.namedPick === undefined) {
    return (
      namedModelRefusalOf({
        request,
        outcome: { kind: 'blocked', code: 'no_provider', message: '' },
      }) ?? BLOCKED_NO_SESSION
    );
  }
  const session = sessionById(state.sessions, request.sessionId);
  if (session === undefined) {
    return BLOCKED_NO_SESSION;
  }
  const finished = turns ?? (await readProviderAgentTurns({ nowMs }));
  const scope = scopeOf({ state, request, session, nowMs, turns: finished });
  if (request.stepLock != null || request.agentLock != null) {
    const locked = resolveLocked({ state, request, session, nowMs, scope });
    if (request.isModelNamed !== true) {
      return locked;
    }
    const isNamedPick =
      locked.kind === 'ready' &&
      locked.provider === request.namedPick?.provider &&
      catalogModelForId({
        provider: request.namedPick.provider,
        modelId: locked.model,
      })?.key === request.namedPick.key;
    return isNamedPick
      ? locked
      : (namedModelRefusalOf({
          request,
          outcome:
            locked.kind === 'blocked'
              ? locked
              : { kind: 'blocked', code: 'no_provider', message: '' },
        }) ?? locked);
  }
  if (scope.availability.isSessionBudgetBlocked === true) {
    return scope.refusal({});
  }
  const weighted = resolveWeighted({
    state,
    request,
    scope,
    nowMs,
    turns: finished,
  });
  const outcome = namedModelRefusalOf({ request, outcome: weighted }) ?? weighted;
  if (
    outcome.kind === 'ready' &&
    !isAutoChildProvider({ provider: outcome.provider, role: request.role })
  ) {
    return {
      kind: 'blocked',
      code: 'provider_unproven',
      message: `${outcome.provider} cannot be confined to a role yet, so Auto does not hand work to it.`,
    };
  }
  return outcome;
};
