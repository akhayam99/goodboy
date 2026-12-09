import {
  providerStanding,
  rankedWeightModels,
  recommendedModelForRole,
  resolveRoleRouting,
  resolveWeight,
  type AutoContext,
} from '@goodboy/core/providers';
import {
  isEffortLevel,
  type AgentRole,
  type EffortLevel,
  type ProviderId,
  type RoleModelPreferences,
  type Step,
} from '@goodboy/types';
import { KIND_TO_ROLE, type AgentKind } from '../session/agent-kind';
import { stepSizeOfWeight } from './engine/stepSizeOfWeight';
import { stepWeightOf } from './engine/stepWeightOf';
import { weightOfPin } from './engine/weightOfPin';

type RoutedStep = Pick<
  Step,
  | 'role'
  | 'size'
  | 'providerOverride'
  | 'modelOverride'
  | 'effort'
  | 'routingLock'
  | 'routingDecision'
>;

type Params = {
  readonly step: RoutedStep | null;
  readonly kind: AgentKind;
  readonly roleModels: RoleModelPreferences | null;
  readonly agentModel?: string | null;
  readonly agentProvider?: ProviderId | null;
  readonly agentEffort?: EffortLevel | null;
  readonly sessionProvider?: ProviderId | null;
  readonly sessionModel?: string | null;
  readonly sessionEffort?: EffortLevel | null;
  readonly scope?: AutoContext | null;
};

type OfferedParams = {
  readonly provider: ProviderId | null | undefined;
  readonly auto: AutoContext | undefined;
};

const offered = ({ provider, auto }: OfferedParams): ProviderId | null => {
  if (provider == null) {
    return null;
  }
  if (auto === undefined) {
    return provider;
  }
  const standing = providerStanding({ provider, context: auto });
  return standing === 'off' || standing === 'not-connected' ? null : provider;
};

type StepRouting = {
  readonly provider: ProviderId;
  readonly model: string;
  readonly effort: EffortLevel | null;
};

type WeightedParams = {
  readonly step: RoutedStep;
  readonly role: AgentRole;
  readonly auto: AutoContext;
};

const weightedStepRouting = ({ step, role, auto }: WeightedParams): StepRouting | null => {
  const { weight } = stepWeightOf({
    role,
    size: step.size,
    provider: step.providerOverride,
    model: step.modelOverride,
    overrides: auto.modelWeights ?? null,
  });
  const resolution = resolveWeight({
    inputs: { ...auto, rule: 'order' },
    need: { role, scope: 'step' },
    weight,
    effort: step.effort != null && isEffortLevel(step.effort) ? step.effort : null,
  });
  if (resolution.kind === 'refused') {
    return null;
  }
  return {
    provider: resolution.provider,
    model: resolution.model,
    effort: resolution.effort,
  };
};

export const resolveStepRouting = ({
  step,
  kind,
  roleModels,
  agentModel,
  agentProvider,
  agentEffort,
  sessionProvider,
  sessionModel,
  sessionEffort,
  scope = null,
}: Params): StepRouting => {
  const auto =
    scope === null
      ? undefined
      : { ...scope, defaultProvider: sessionProvider ?? scope.defaultProvider };
  const pinnedWeight =
    step == null || step.size != null
      ? null
      : weightOfPin({ provider: step.providerOverride, model: step.modelOverride });
  const size =
    step?.size ?? (pinnedWeight === null ? null : stepSizeOfWeight({ weight: pinnedWeight }));
  const fallback = resolveRoleRouting({
    role: KIND_TO_ROLE[kind],
    prefs: roleModels,
    size,
    ...(auto !== undefined && { auto }),
  });
  const decided = step?.routingLock?.pick ?? step?.routingDecision?.selected ?? null;
  if (decided !== null) {
    return {
      provider: decided.provider,
      model: decided.model,
      effort: decided.effort,
    };
  }
  if (step != null && auto !== undefined && agentModel == null && agentProvider == null) {
    const weighted = weightedStepRouting({
      step,
      role: step.role ?? KIND_TO_ROLE[kind],
      auto,
    });
    if (weighted !== null) {
      return weighted;
    }
  }
  const hidden = auto?.hidden ?? null;
  const cli = auto ?? null;
  const role = step?.role;
  const roleRouting =
    role != null
      ? resolveRoleRouting({
          role,
          prefs: roleModels,
          size,
          ...(auto !== undefined && { auto }),
        })
      : null;
  const preference =
    roleRouting ??
    resolveRoleRouting({
      role: KIND_TO_ROLE[kind],
      prefs: roleModels,
      size,
      ...(auto !== undefined && { auto }),
    });
  const preferredProvider = preference.isOverride ? preference.provider : null;
  const provider =
    agentProvider ??
    preferredProvider ??
    offered({ provider: sessionProvider, auto }) ??
    roleRouting?.provider ??
    fallback.provider;
  const roleModel =
    role != null
      ? recommendedModelForRole({ role, provider, prefs: roleModels, size, hidden, cli })
      : null;
  const kindModel =
    provider === fallback.provider
      ? fallback.model
      : recommendedModelForRole({
          role: KIND_TO_ROLE[kind],
          provider,
          prefs: roleModels,
          size,
          hidden,
          cli,
        });
  const preferredEffort = preference.isOverride ? preference.effort : null;
  const sessionScopedModel = provider === sessionProvider ? sessionModel : null;
  const pinnedModel =
    pinnedWeight === null
      ? null
      : (rankedWeightModels({
          provider,
          weight: pinnedWeight,
          canUseThinker: false,
          context: auto ?? { defaultProvider: provider },
        })[0]?.key ?? null);
  return {
    provider,
    model: agentModel ?? pinnedModel ?? roleModel ?? sessionScopedModel ?? kindModel,
    effort:
      step?.effort ??
      agentEffort ??
      preferredEffort ??
      sessionEffort ??
      roleRouting?.effort ??
      fallback.effort,
  };
};
