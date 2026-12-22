import {
  extractSpawnModel,
  PROVIDER_ARG_FLAGS,
  resolveModelArgs,
  CLI_CREDENTIAL,
  PROVIDER_API_KEY_ENV,
  isApiProvider,
  acpRunOf,
  customRunOf,
  providerFlags,
  fallbackWantsThinker,
} from '@goodboy/core/providers';
import type { EffortLevel, ProviderId, ProviderRunId, TurnProviderOverride } from '@goodboy/types';
import { resolveProviderForTurn } from '../../../features/providers/routing';
import { runRouteOf } from '../../../features/providers/runRouteOf';
import { encodeAuthRequiredMessage } from '../../../features/chat/turn';
import { EFFORT_LEVELS } from '../../../features/chat/utils/chat-constants';
import { KIND_TO_ROLE, classifyAgent } from '../../../features/session/agent-kind';
import { autoRoutableProviders } from '../../../features/providers/autoRoutableProviders';
import { liveSessionPreference } from '../../runtime/models/liveSessionPreference';
import { selectModelOnProvider } from '../../runtime/models/selectModelOnProvider';
import { overrideOffNoticeMessage, type OverrideScope } from './overrideOffNoticeMessage';
import { overrideScopeOf } from './overrideScopeOf';
import { pickedTurnExecution } from './pickedTurnExecution';
import { stepWeightRoute } from './stepWeight/stepWeightRoute';
import { budgetRoutingNoticeMessage, budgetRoutingReason } from './budgetRoutingNoticeMessage';
import { refusedFallbackModel } from './refusal/refusedFallbackModel';
import { resolveTurnModelSelection } from './resolveTurnModelSelection';
import { turnNodeRouting } from './turnNodeRouting';
import { selectResolvedSettings } from '../overrides/selectResolvedSettings';
import type { AutoChildRefusal, GetFn, WithInput, TurnPhaseValue } from './types';
import { turnDone, turnReady } from './turnPhase';
import { NOT_BLOCKED } from './notBlocked';
import { turnRefusalMessage } from './refusal/turnRefusalMessage';
import type { PreparedTurn } from './prepareTurn';
import { resolveChildTurn } from './childTurn/resolveChildTurn';
import { isOnChildRoute } from './childTurn/isOnChildRoute';

type Params = Readonly<{
  get: GetFn;
  ctx: WithInput &
    Pick<PreparedTurn, 'session' | 'now' | 'activeAgentId' | 'activeAgent' | 'phaseDefinition'>;
}>;

const newRunId = (): ProviderRunId => crypto.randomUUID() as ProviderRunId;

type RefuseChildParams = Readonly<{
  get: GetFn;
  ctx: Params['ctx'];
  refusal: AutoChildRefusal;
}>;

const refuseChildTurn = ({ get, ctx, refusal }: RefuseChildParams) => {
  get().appendTurnEvent(ctx.activeAgentId, ctx.input.sessionId, {
    kind: 'error',
    runId: newRunId(),
    message: turnRefusalMessage({ refusal }),
    at: ctx.now(),
  });
  return turnDone({ result: { blockedOverBudget: false, autoChildRefusal: refusal } });
};

export const routeTurn = async ({ get, ctx }: Params) => {
  const { sessionId, override, force, retry } = ctx.input;
  const { session, now, activeAgentId, activeAgent, phaseDefinition } = ctx;
  const resolution = await resolveChildTurn({ agentId: activeAgentId });
  if (resolution.kind === 'unresolved') {
    return refuseChildTurn({ get, ctx, refusal: 'auto_child_unread' });
  }
  const childTurn = resolution.kind === 'child' ? resolution.child : null;
  const childRoute: TurnProviderOverride | undefined =
    childTurn === null
      ? undefined
      : { providerId: childTurn.route.provider, model: childTurn.route.model, explicit: true };

  const nodeRouting = turnNodeRouting({
    agent:
      (get().sessionPhaseRuns[sessionId] ?? []).find(
        (candidate) => candidate.id === activeAgentId,
      ) ?? null,
    step: phaseDefinition,
  });
  const stepRoute =
    phaseDefinition == null
      ? null
      : await stepWeightRoute({
          state: get(),
          sessionId,
          step: phaseDefinition,
          decided: nodeRouting,
        });
  const nodePick = stepRoute?.kind === 'ready' ? stepRoute.pick : null;
  const nodeProvider: ProviderId | null = nodePick?.provider ?? null;
  const nodeModel: string | null = nodePick?.model ?? null;
  const nodeEffort: EffortLevel | null = nodePick?.effort ?? null;
  const nodeOverride: TurnProviderOverride | undefined =
    nodeProvider !== null
      ? {
          providerId: nodeProvider,
          ...(nodeModel !== null && {
            model: nodeModel,
          }),
        }
      : undefined;
  const askedOverride =
    session.providerPreference.allowTurnOverride && override != null ? override : undefined;
  const asked = [
    ...(askedOverride?.explicit === true ? [askedOverride] : []),
    ...(retry != null ? [{ providerId: retry.provider, model: retry.model }] : []),
  ];
  if (
    childTurn !== null &&
    asked.some((candidate) => !isOnChildRoute({ route: childTurn.route, override: candidate }))
  ) {
    return refuseChildTurn({ get, ctx, refusal: 'auto_child_off_route' });
  }
  const turnOverride = childRoute ?? askedOverride;
  const agentProvider =
    childTurn === null ? (get().agentProviderOverride[activeAgentId] ?? null) : null;
  const agentModelPin =
    childTurn === null ? (get().agentModelOverride[activeAgentId] ?? null) : null;
  const agentOverride: TurnProviderOverride | undefined = agentProvider
    ? { providerId: agentProvider, ...(agentModelPin != null && { model: agentModelPin }) }
    : undefined;
  const retryOverride: TurnProviderOverride | undefined =
    retry != null && childTurn === null
      ? { providerId: retry.provider, model: retry.model }
      : undefined;
  const pickedOverride = turnOverride?.explicit === true ? turnOverride : undefined;
  if (
    stepRoute?.kind === 'refused' &&
    childRoute === undefined &&
    retryOverride === undefined &&
    pickedOverride === undefined
  ) {
    get().appendTurnEvent(activeAgentId, sessionId, {
      kind: 'error',
      runId: newRunId(),
      message: stepRoute.message,
      at: now(),
    });
    return turnDone({ result: NOT_BLOCKED });
  }
  const effectiveOverride =
    childRoute ?? retryOverride ?? pickedOverride ?? nodeOverride ?? turnOverride ?? agentOverride;
  const overrideScope: OverrideScope = overrideScopeOf({
    effective: effectiveOverride,
    agent: agentOverride,
  });

  const connectedProviders = autoRoutableProviders({
    providers: get().providers,
    pinned: effectiveOverride?.providerId ?? null,
  });

  const livePreference = liveSessionPreference({ state: get(), session });
  const routingPreference =
    (effectiveOverride === agentOverride && agentOverride !== undefined) ||
    (effectiveOverride === nodeOverride && nodeOverride !== undefined) ||
    childRoute !== undefined ||
    retry != null
      ? { ...livePreference, allowTurnOverride: true }
      : livePreference;

  const routingDecision = await resolveProviderForTurn({
    sessionPreference: routingPreference,
    turnOverride: effectiveOverride,
    connectedProviders,
    cooldowns: get().providerCooldowns,
    ...(force === true ? { force: true } : {}),
    ...(phaseDefinition != null ? { keepPreferredOverThreshold: true } : {}),
  });

  if (routingDecision.reason === 'all-exceeded') {
    const runId = newRunId();
    get().appendTurnEvent(activeAgentId, sessionId, {
      kind: 'error',
      runId,
      message: turnRefusalMessage({ refusal: 'provider_limit' }),
      at: now(),
    });
    return turnDone({ result: { blockedOverBudget: true } });
  }

  if (childTurn !== null && routingDecision.selectedProvider !== childTurn.route.provider) {
    return refuseChildTurn({ get, ctx, refusal: 'auto_child_off_route' });
  }

  if (routingDecision.reason === 'override-off' && effectiveOverride !== nodeOverride) {
    get().appendTurnEvent(activeAgentId, sessionId, {
      kind: 'decision_note',
      runId: newRunId(),
      message: overrideOffNoticeMessage({
        provider: routingDecision.selectedProvider,
        scope: overrideScope,
      }),
      at: now(),
    });
  }

  const movedForBudget = budgetRoutingReason({ reason: routingDecision.reason });

  if (
    routingDecision.fallbackUsed &&
    routingDecision.fallbackFrom !== undefined &&
    movedForBudget !== null
  ) {
    get().appendTurnEvent(activeAgentId, sessionId, {
      kind: 'error',
      runId: newRunId(),
      message: budgetRoutingNoticeMessage({
        from: routingDecision.fallbackFrom,
        to: routingDecision.selectedProvider,
        reason: movedForBudget,
      }),
      at: now(),
    });
  }

  const provider: ProviderId = routingDecision.selectedProvider;
  const agentKindOverrideForTurn = get().agentKindOverride[activeAgentId] ?? null;
  const turnAgentKind =
    activeAgent != null
      ? classifyAgent({ agent: activeAgent, override: agentKindOverrideForTurn })
      : (agentKindOverrideForTurn ?? 'generic');
  const autoStepModel =
    phaseDefinition != null && nodeModel === null
      ? selectModelOnProvider({
          state: get(),
          sessionId,
          role: phaseDefinition.role ?? 'custom',
          provider,
        })
      : phaseDefinition == null && routingDecision.fallbackUsed
        ? selectModelOnProvider({
            state: get(),
            sessionId,
            role: KIND_TO_ROLE[turnAgentKind],
            provider,
          })
        : null;
  const rawEffort = nodeEffort ?? get().agentEffortOverride[activeAgentId] ?? null;
  const requestedEffort = EFFORT_LEVELS.find((level) => level === rawEffort);
  const selectionParams = {
    provider,
    routingDecision,
    phaseModelOverride: nodeModel,
    phaseProviderOverride: nodeProvider,
    autoStepModel,
    turnOverride,
    agentModelPin,
    agentProvider,
    requestedEffort,
  };
  const requestedSelection = resolveTurnModelSelection({
    ...selectionParams,
    retryModel:
      retry != null && retry.provider === provider && childTurn === null ? retry.model : null,
  });
  const refusedFallback =
    retry == null && childTurn === null
      ? refusedFallbackModel({
          state: get(),
          provider,
          key: requestedSelection.key,
          isThinkerWanted: fallbackWantsThinker({ role: KIND_TO_ROLE[turnAgentKind] }),
        })
      : null;
  const modelSelection =
    refusedFallback === null
      ? requestedSelection
      : resolveTurnModelSelection({ ...selectionParams, retryModel: refusedFallback });
  const resolvedModel = resolveModelArgs({ provider, selection: modelSelection });
  const spawnModel = extractSpawnModel({ provider, args: resolvedModel.args });
  const model = spawnModel;
  if (
    childTurn !== null &&
    !isOnChildRoute({
      route: childTurn.route,
      override: { providerId: provider, model: spawnModel },
    })
  ) {
    return refuseChildTurn({ get, ctx, refusal: 'auto_child_off_route' });
  }
  const picked = pickedTurnExecution({ override: pickedOverride });
  const ranAsPicked = picked.kind === 'unspecified' || picked.id === spawnModel;
  if (pickedOverride != null && refusedFallback !== null) {
    void get().emitNotification({
      kind: 'error',
      severity: 'warning',
      title: 'That model cannot run on this account',
      body: `${requestedSelection.key} is not available on your ${provider} plan, so this turn ran on ${modelSelection.key}. Test connection in Settings lets it be tried again.`,
      sessionId,
    });
  }
  if (
    pickedOverride != null &&
    refusedFallback === null &&
    (provider !== pickedOverride.providerId || picked.kind === 'unresolved' || !ranAsPicked)
  ) {
    void get().emitNotification({
      kind: 'error',
      severity: 'warning',
      title: "The turn didn't run on the model you picked",
      body: `you picked ${pickedOverride.providerId}/${picked.kind === 'unspecified' ? spawnModel : picked.id}, the turn ran on ${provider}/${spawnModel}`,
      sessionId,
    });
  }
  const explicitEffortFlag = PROVIDER_ARG_FLAGS[provider].effortFlag;
  const effortFlagIndex =
    explicitEffortFlag == null ? -1 : resolvedModel.args.indexOf(explicitEffortFlag);
  const codexEffort = resolvedModel.args
    .find((argument) => argument.startsWith('model_reasoning_effort='))
    ?.split('"')[1];
  const effortFlag = effortFlagIndex >= 0 ? resolvedModel.args[effortFlagIndex + 1] : codexEffort;

  const boundCredentialId = selectResolvedSettings({ state: get(), sessionId })?.providerBindings[
    provider
  ];
  const effectiveCredentialId =
    isApiProvider({ id: provider }) &&
    (boundCredentialId === undefined || boundCredentialId === CLI_CREDENTIAL)
      ? get().providerCredentials.find((credential) => credential.providerId === provider)?.id
      : boundCredentialId;
  const keyLabel =
    effectiveCredentialId === undefined || effectiveCredentialId === CLI_CREDENTIAL
      ? null
      : (get().providerCredentials.find((credential) => credential.id === effectiveCredentialId)
          ?.label ?? null);
  const apiKeyEnv = PROVIDER_API_KEY_ENV[provider];
  const apiKeyBinding =
    effectiveCredentialId !== undefined &&
    effectiveCredentialId !== CLI_CREDENTIAL &&
    apiKeyEnv !== undefined
      ? { apiKeyEnv, credentialId: effectiveCredentialId }
      : undefined;

  if (
    providerFlags({ id: provider }).hasCustomEndpoint &&
    customRunOf({ model: spawnModel }) === null
  ) {
    const runId = newRunId();
    get().appendTurnEvent(activeAgentId, sessionId, {
      kind: 'error',
      runId,
      message: 'This model belongs to a provider that was removed. Pick another model.',
      at: now(),
    });
    return turnDone({ result: NOT_BLOCKED });
  }

  if (providerFlags({ id: provider }).hasAcpAgent && acpRunOf({ model: spawnModel }) === null) {
    const runId = newRunId();
    get().appendTurnEvent(activeAgentId, sessionId, {
      kind: 'error',
      runId,
      message: 'This agent was removed. Pick another model.',
      at: now(),
    });
    return turnDone({ result: NOT_BLOCKED });
  }

  const authState = get().authResults?.[provider] ?? null;
  if (authState?.state === 'disconnected' && !apiKeyBinding) {
    const runId = newRunId();
    get().appendTurnEvent(activeAgentId, sessionId, {
      kind: 'error',
      runId,
      message: encodeAuthRequiredMessage({ providerId: provider, identity: authState.identity }),
      at: now(),
    });
    return turnDone({ result: NOT_BLOCKED });
  }
  return turnReady({
    value: {
      provider,
      model,
      spawnModel,
      routingDecision,
      turnAgentKind,
      rawEffort,
      modelSelection,
      resolvedModel,
      effortFlag,
      route: runRouteOf({ provider, model: spawnModel, keyLabel }),
      apiKeyBinding,
      connectedProviders,
      childTurn,
    },
  });
};

export type RoutedTurn = TurnPhaseValue<typeof routeTurn>;
