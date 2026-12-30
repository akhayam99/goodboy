export { computeCostUsd, priceFor } from './claude/cost';

export { getProviderModelPrice } from './model-price';

export {
  OPENCODE_ROUTING,
  PROVIDER_KIND,
  isApiProvider,
  opencodeModelArg,
} from './provider-catalog';

export { PROVIDER_LIFECYCLE_COMMANDS, canLogout } from './provider-commands';

export { lifecycleCommandOf, type LifecycleCommand } from './lifecycleCommandOf';

export { cleanCliVersion, isCliVersionBelow, newestCliVersion } from './cliVersion';

export {
  cliGate,
  cliSupportedSibling,
  outdatedCliModels,
  type CliGate,
  type CliRequirement,
} from './cliGate';

export { PROVIDER_CONNECT_CAPABILITIES } from './provider-connect';

export { DEFAULT_SESSION_PROVIDER_PREFERENCE } from './provider-preference';

export { setCustomModelsKeptOff, setCustomProviders } from './custom/customCatalog';
export { modelsOffByOldRule } from './custom/modelsOffByOldRule';
export { MAX_LIVE_MODELS, setLiveModels } from './live/liveCatalog';
export { unknownListedIds } from './live/unknownListedIds';
export { customRunOf, type CustomRun } from './custom/customRun';
export { checkCustomBaseUrl, type CustomBaseUrlCheck } from './custom/customBaseUrl';
export { customProviderMark } from './custom/customProviderMark';
export { uniqueTextsOf } from './custom/uniqueTextsOf';
export { readableModelName } from './custom/readableModelName';
export {
  CUSTOM_PRESETS,
  type CustomPreset,
  type CustomPresetDomain,
  type PublicCatalog,
} from './custom/customPresets';
export { customOpencodeProviderId, customModelsOf } from './custom/customModels';

export { setAcpAgents } from './acp/acpCatalog';
export { acpAgentIdOf } from './acp/acpAgentIdOf';
export { acpRunOf, type AcpRun } from './acp/acpRun';
export { ACP_PRESETS, type AcpPreset } from './acp/acpPresets';
export { checkAcpCommand, splitAcpArgs, type AcpCommandCheck } from './acp/acpCommand';

export { CLI_CREDENTIAL } from './provider-credential';

export { PROVIDER_API_KEY_ENV } from './provider-api-key-env';

export { parseStreamJsonLine, type ParseContext } from './claude/parser';
export { unreportedUsageOf } from './shared/unreportedUsageOf';

export { parseCodexRateLimits } from './limits/parseCodexRateLimits';

export {
  parseCodexAppServerLimits,
  parseCodexResetCredits,
} from './limits/parseCodexAppServerLimits';

export {
  parseResetOutcome,
  resetAdvice,
  type ResetAdvice,
  type ResetOutcome,
} from './limits/resetAdvice';

export {
  claudeUsageResultTextOf,
  parseClaudeUsageProbeOutput,
  parseClaudeUsageText,
} from './limits/parseClaudeUsageText';

export { mergeProviderLimits } from './limits/mergeProviderLimits';

export { sortLimitWindows } from './limits/sortLimitWindows';

export {
  LIMITS_STALE_MS,
  LIMITS_WARNING_FRACTION,
  ROOM_RECENT_WINDOW_MS,
  ROOM_TURNS_WINDOW_MS,
} from './limits/constants';

export { providerLoad } from './limits/providerLoad';
export { providersProvenOpen, type CleanRun } from './limits/providersProvenOpen';

export { providerRoom, type ProviderRoom } from './limits/providerRoom';

export {
  PROVIDERS_REPORTING_LIMITS,
  limitsChipOf,
  selectLimitsChips,
  type LimitsChip,
  type LimitsChipState,
} from './limits/selectLimitsChips';

export { providersAtLimit } from './limits/providersAtLimit';

export { PROVIDER_CAPABILITIES, getCapabilities, getDefaultTurnModel } from './capabilities';

export {
  PROVIDER_FLAGS,
  providerFlags,
  providersOnSameBinary,
  type ProviderFlags,
  type ProviderStatusSlot,
} from './providerFlags';

export { autoModelForRole, recommendedModelForRole, type AutoModelChoice } from './auto-model';

export { resolveModelForProvider } from './model-map';

export { resolveModelIdForProvider } from './resolveModelIdForProvider';

export { canonicalModelId } from './canonicalModelId';

export { modelCatalogKey } from './modelCatalogKey';

export { MODEL_CATALOGS } from './catalogs';

export { catalogModelForId } from './catalogModelForId';

export { ANTHROPIC_CATALOG } from './claude/catalog';

export { CODEX_CATALOG } from './codex/catalog';

export { CURSOR_CATALOG } from './cursor/catalog';

export { OPENCODE_CATALOG } from './opencode/catalog';

export { OPENROUTER_CATALOG } from './openrouter/catalog';

export { defaultModelSelection } from './defaultModelSelection';

export { modelIdForSelection } from './modelIdForSelection';

export { parseLegacyId } from './parseLegacyId';

export { remapModelSelection } from './remapModelSelection';

export { resolveCursorCombo } from './cursorCombo';

export { modelAxes } from './modelAxes';

export {
  isModelHidden,
  legacyHiddenModels,
  parseHiddenModels,
  parseSeenModels,
  selectableModels,
  visibleCatalog,
  visibleModelCount,
  withModelsVisible,
  type HiddenModels,
} from './modelVisibility';

export { followCatalogHidden, type FollowedCatalog } from './followCatalogHidden';

export { modelHasEffortAxis } from './modelHasEffortAxis';

export { clampEffortForModel, modelEffortLevels } from './clampEffortForModel';

export { resolveModelArgs } from './resolveModelArgs';

export { PROVIDER_ARG_FLAGS, extractSpawnModel, type ProviderArgFlags } from './providerArgFlags';

export { resolveStoredModelSelection } from './resolveStoredModelSelection';

export { resolvedStoredModelId } from './resolvedStoredModelId';

export { resolveTaskModel } from './task-models';

export {
  nextRoleModelChoice,
  resolveRoleChoice,
  resolveRoleRouting,
  roleModelChoices,
  roleModelSetPreference,
  type PinnedUnavailable,
  type ResolvedRoleChoice,
  type ResolvedRoleRouting,
} from './role-models';

export {
  resolveAuto,
  type AutoContext,
  type AutoPick,
  type AutoSlot,
  type AutoStep,
} from './autoRouting/resolveAuto';

export {
  enabledProvidersOf,
  firstOnProvider,
  providerCandidates,
  providerStanding,
  seedProviderPolicy,
  workingProviders,
  type ProviderCandidatesContext,
  type ProviderStanding,
} from './autoRouting/providerCandidates';

export { buildCandidates } from './candidates/buildCandidates';

export { canScoutUseBrowser } from './candidates/canScoutUseBrowser';

export { bestCandidate } from './candidates/bestCandidate';

export { checkPick, type CheckedPick } from './candidates/checkPick';

export { CANDIDATES_BLOCK_BUDGET, formatCandidatesBlock } from './candidates/formatCandidatesBlock';

export {
  CANDIDATE_CAUSES,
  candidateCauseTextOf,
  candidateOrderFactOf,
  type CandidateCause,
} from './candidates/candidateCauses';

export { modelFamily, type ModelFamily } from './candidates/modelFamily';

export { stepSizeOf } from './candidates/stepSizeOf';

export { catalogDescriptor } from './catalogDescriptor';

export { defaultEffortForWeight } from './weights/defaultEffortForWeight';

export { defaultHiddenModels } from './weights/defaultHiddenModels';

export { modelWeightId } from './weights/modelWeightId';

export { newestModelKeys } from './weights/newestModelKeys';

export { rankedWeightModels } from './weights/rankedWeightModels';

export { resolveWeight, type WeightResolution } from './weights/resolveWeight';

export { resolveWeightEffort, type WeightEffort } from './weights/resolveWeightEffort';

export { weightClassOf, type ModelWeightOverrides } from './weights/weightClassOf';

export { weightOfDifficulty } from './weights/weightOfDifficulty';

export type {
  Candidate,
  CandidateExclusion,
  CandidateInputs,
  CandidateList,
  CandidateNeed,
  CandidatePick,
  CandidateRoom,
  CandidateScope,
} from './candidates/types';

export {
  PROVIDER_HEADROOM_STALE_MS,
  providerHeadroom,
  providersByHeadroom,
  readHeadroom,
  type HeadroomMap,
  type HeadroomReading,
  type ProviderHeadroom,
} from './limits/providerHeadroom';

export { AUTO_DEFAULTS, isCuratedProvider, type CuratedProviderId } from './autoRouting/defaults';

export { isSizeMovingRung, rungForStep } from './autoRouting/slotRungs';

export { workflowModelProfile } from './workflowModelProfiles';

export { latestInGroup, type ModelLine } from './latestInGroup';

export { getCheapModel, getDefaultBinary } from './cli-defaults';

export { planTurnFallback, type TurnFailureKind, type TurnFallbackPlan } from './planTurnFallback';

export { fallbackWantsThinker } from './fallbackWantsThinker';

export { strongestModelForTier } from './strongestModelForTier';

export { planAlternateTaskModel, planTaskModelFallback } from './task-model-fallback';

export {
  runWithModelFallback,
  type BackgroundAnswer,
  type BackgroundAttempt,
  type BackgroundMiss,
  type BackgroundPool,
} from './background-retry';

export { cliModelId } from './cliModelId';

export {
  createJsonLineAssembler,
  type JsonLineAssembler,
  type JsonLineAssemblerResult,
} from './shared/createJsonLineAssembler';

export { extractAuxOutput, type AuxOutput, type AuxUsage } from './aux-output';

export { runAuxOneShot, type AuxSpawnResult } from './aux-spawn';

export { classifyProviderError } from './failure/classifyProviderError';
export { parseUsageLimitResetAt } from './failure/parseUsageLimitResetAt';
export { providerFailureOfError } from './failure/providerFailureOfError';
export { providerRunFailureOf } from './failure/providerRunFailureOf';
export { ProviderRunError } from './failure/ProviderRunError';
export { withoutCliNoise } from './failure/withoutCliNoise';
export type {
  ProviderErrorClassification,
  ProviderFailure,
  ReadOnlyUnheldReason,
} from './failure/types';

export { getModelDescriptor, getModelProvider } from './model-display';

export { computeProviderCostUsd } from './provider-cost';

export { contextTokensForUsage, inputTokensForUsage } from './context-tokens';

export { assessTurnWeight, type TurnWeight } from './turn-weight';

export { costCoverage, type CostCoverage } from './cost-coverage';

export { computeCursorCostUsd } from './cursor/cost';

export { CURSOR_AUTO_MODEL, CURSOR_MODELS } from './cursor/models';

export { parseCursorStreamLine } from './cursor/parser';

export { computeCodexCostUsd } from './codex/cost';

export { parseJsonLine as parseCodexJsonLine } from './codex/parser';

export { OPENROUTER_MODELS } from './openrouter/constants';

export { computeOpenCodeCostUsd } from './opencode/cost';

export { parseJsonLine as parseOpenCodeJsonLine } from './opencode/parser';

export { parseJsonLine as parseCopilotJsonLine } from './copilot/parser';

export { computeGeminiCostUsd } from './gemini/cost';

export { parseJsonLine as parseGeminiJsonLine } from './gemini/parser';

export {
  explainResolution,
  skippedPinNote,
  mergeLayers,
  resolveSlot,
  type LayerName,
  type MergedLayers,
  type Resolution,
  type ResolveContext,
  type ResolveLayer,
  type ResolveLayers,
  type ResolveNames,
  type ResolvePin,
  type ResolvePins,
  type ResolveSkip,
  type ResolveSlot,
  type ResolveSource,
  type ResolveVia,
  type SkipReason,
} from './resolve';

export {
  FAILURE_HOLD_MS,
  providerAvailabilityOf,
  RATE_LIMITED_HOLD_MS,
} from './availability/providerAvailabilityOf';

export {
  FOCUS_THROTTLE_MS,
  HEALTHY_CHECK_MS,
  isAvailabilityStale,
  nextAvailabilityProbeAt,
  RESET_MARGIN_MS,
  STALE_CHECK_MS,
} from './availability/nextAvailabilityProbeAt';

export { isProviderUsable } from './availability/isProviderUsable';

export type {
  ProviderAvailability,
  ProviderAvailabilityState,
  ProviderFailureClass,
  ProviderFailureMark,
} from './availability/types';
