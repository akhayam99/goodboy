import type {
  BudgetCheckResult,
  BudgetPeriod,
  ProviderId,
  ProviderName,
  RoutingDecision,
  RoutingReason,
  SessionProviderPreference,
  TurnProviderOverride,
} from '@goodboy/types';

export type ResolveProviderInput = {
  sessionPreference: SessionProviderPreference;
  turnOverride?: TurnProviderOverride;
  connectedProviders: ProviderId[];
  budgetChecker: {
    checkProviderBudget: (
      provider: ProviderName,
      period: BudgetPeriod,
    ) => Promise<BudgetCheckResult>;
  };
  cooldownChecker?: {
    isProviderCoolingDown: (provider: ProviderId) => boolean;
  };
  getDefaultModel: (provider: ProviderId) => string;
  force?: boolean;
  keepPreferredOverThreshold?: boolean;
};

export const PROVIDER_ID_TO_NAME: Readonly<Record<ProviderId, ProviderName>> = {
  anthropic: 'anthropic',
  cursor: 'cursor',
  codex: 'openai',
  gemini: 'gemini',
  copilot: 'copilot',
  opencode: 'opencode',
  openrouter: 'openrouter',
  moonshot: 'moonshot',
  custom: 'custom',
  acp: 'acp',
};

export const resolveProvider = async (input: ResolveProviderInput): Promise<RoutingDecision> => {
  const {
    sessionPreference,
    turnOverride,
    connectedProviders,
    budgetChecker,
    cooldownChecker,
    getDefaultModel,
  } = input;
  const force = input.force === true;
  const isCoolingDown = (provider: ProviderId): boolean =>
    cooldownChecker?.isProviderCoolingDown(provider) === true;

  const useOverride = turnOverride !== undefined && sessionPreference.allowTurnOverride;

  const enabled = sessionPreference.enabledProviders;
  const enabledSet = enabled && enabled.length > 0 ? new Set<ProviderId>(enabled) : null;
  const isEnabled = (provider: ProviderId): boolean =>
    enabledSet === null || enabledSet.has(provider);

  const preferredProvider: ProviderId = useOverride
    ? turnOverride!.providerId
    : sessionPreference.defaultProvider;

  const preferredModel =
    useOverride && turnOverride!.model !== undefined
      ? turnOverride!.model
      : preferredProvider === sessionPreference.defaultProvider
        ? (sessionPreference.defaultModel ?? getDefaultModel(preferredProvider))
        : getDefaultModel(preferredProvider);

  const preferredName = PROVIDER_ID_TO_NAME[preferredProvider];
  const preferredConnected = connectedProviders.includes(preferredProvider);
  const preferredAllowed = useOverride || isEnabled(preferredProvider);
  const preferredResult = await budgetChecker.checkProviderBudget(preferredName, 'monthly');

  const keptReason: RoutingReason = useOverride
    ? isEnabled(preferredProvider)
      ? 'override'
      : 'override-off'
    : 'preferred';

  const keepPreferred: RoutingDecision = {
    selectedProvider: preferredProvider,
    selectedModel: preferredModel,
    reason: keptReason,
    fallbackUsed: false,
  };

  const preferredCoolingDown = isCoolingDown(preferredProvider);
  const preferredUsable =
    preferredConnected && preferredAllowed && !preferredResult.exceeded && !preferredCoolingDown;

  if (preferredUsable && !preferredResult.overThreshold) {
    return keepPreferred;
  }

  if (preferredUsable && input.keepPreferredOverThreshold === true) {
    return keepPreferred;
  }

  const movedForThreshold = preferredUsable && preferredResult.overThreshold;
  const budgetReason: RoutingReason = movedForThreshold ? 'fallback-threshold' : 'fallback-budget';
  const unusableReason: RoutingReason =
    preferredConnected && preferredAllowed && preferredCoolingDown
      ? 'fallback-cooldown'
      : 'fallback-disconnected';
  const fallbackReason: RoutingReason =
    preferredConnected && preferredAllowed && !preferredCoolingDown ? budgetReason : unusableReason;

  const moveTo = (candidate: ProviderId): RoutingDecision => ({
    selectedProvider: candidate,
    selectedModel: getDefaultModel(candidate),
    reason: fallbackReason,
    fallbackUsed: true,
    fallbackFrom: preferredProvider,
  });

  let overThresholdCandidate: ProviderId | null = null;

  for (const candidate of connectedProviders) {
    if (candidate === preferredProvider) {
      continue;
    }
    if (!isEnabled(candidate)) {
      continue;
    }
    if (isCoolingDown(candidate)) {
      continue;
    }

    const candidateName = PROVIDER_ID_TO_NAME[candidate];
    const candidateResult = await budgetChecker.checkProviderBudget(candidateName, 'monthly');

    if (candidateResult.exceeded) {
      continue;
    }
    if (!candidateResult.overThreshold) {
      return moveTo(candidate);
    }
    if (overThresholdCandidate === null) {
      overThresholdCandidate = candidate;
    }
  }

  if (movedForThreshold) {
    return keepPreferred;
  }

  if (overThresholdCandidate !== null) {
    return moveTo(overThresholdCandidate);
  }

  if (!preferredConnected) {
    return keepPreferred;
  }

  if (preferredCoolingDown && !preferredResult.exceeded) {
    return keepPreferred;
  }

  return {
    selectedProvider: preferredProvider,
    selectedModel: preferredModel,
    reason: force && preferredAllowed ? 'forced-over-budget' : 'all-exceeded',
    fallbackUsed: false,
  };
};
