import type {
  ProviderStatus,
  ProviderAuthResults,
  ProviderDisplayInfo,
} from '../../../features/providers/providers';
import { buildProviderList } from '../../../features/providers/providers';
import type { ProviderLifecycleMap, ProviderConnectMap, ConnectionTestState } from './types';
import { INITIAL_HEALTH_MAP, type ProviderHealthMap } from './providerHealth';
import { INITIAL_LIFECYCLE_MAP, INITIAL_CONNECT_MAP } from './types';
import type { ProviderId } from '@goodboy/types';
import type { CliRequirement } from '@goodboy/core/providers';
import type { ProviderCooldowns } from '../../../features/providers/routing';
import type { UnavailableModel } from './unavailableModelsSetting';
import { customProvidersInitialState, type CustomProvidersState } from '../customProviders/state';

export type ProvidersState = CustomProvidersState & {
  readonly providerStatus: ProviderStatus | null;
  readonly cursorStatus: ProviderStatus | null;
  readonly codexStatus: ProviderStatus | null;
  readonly geminiStatus: ProviderStatus | null;
  readonly authResults: ProviderAuthResults | null;
  readonly providers: ReadonlyArray<ProviderDisplayInfo>;
  readonly providerHealth: ProviderHealthMap;
  readonly providerConnectionTests: Partial<Readonly<Record<ProviderId, ConnectionTestState>>>;
  readonly providerProbeSeq: number;
  readonly providerLifecycle: ProviderLifecycleMap;
  readonly providerConnect: ProviderConnectMap;
  readonly cliRequirements: ReadonlyArray<CliRequirement>;
  readonly unavailableModels: ReadonlyArray<UnavailableModel>;
  readonly providerCooldowns: ProviderCooldowns;
  readonly helperProviderFailures: ProviderCooldowns;
};

export const providersInitialState: ProvidersState = {
  ...customProvidersInitialState,
  providerStatus: null,
  cursorStatus: null,
  codexStatus: null,
  geminiStatus: null,
  authResults: null,
  providers: buildProviderList({
    anthropic: null,
    cursor: null,
    codex: null,
    gemini: null,
    copilot: null,
    opencode: null,
    openrouter: null,
    moonshot: null,
    custom: null,
  }),
  providerHealth: INITIAL_HEALTH_MAP,
  providerProbeSeq: 0,
  providerConnectionTests: {},
  providerLifecycle: INITIAL_LIFECYCLE_MAP,
  providerConnect: INITIAL_CONNECT_MAP,
  cliRequirements: [],
  unavailableModels: [],
  providerCooldowns: {},
  helperProviderFailures: {},
};
