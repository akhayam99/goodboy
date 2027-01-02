import type { ModelRoutingProfile } from './workflow-routing';

export type ProviderId =
  | 'anthropic'
  | 'cursor'
  | 'codex'
  | 'gemini'
  | 'copilot'
  | 'opencode'
  | 'openrouter'
  | 'moonshot'
  | 'custom'
  | 'acp';

export const PROVIDER_IDS = [
  'anthropic',
  'cursor',
  'codex',
  'gemini',
  'copilot',
  'opencode',
  'openrouter',
  'moonshot',
  'custom',
  'acp',
] as const satisfies readonly ProviderId[];

type Expect<T extends true> = T;
type ProviderIdsAreTotal =
  Exclude<ProviderId, (typeof PROVIDER_IDS)[number]> extends never ? true : false;
type _ProviderIdsTotalCheck = Expect<ProviderIdsAreTotal>;

export type ProviderConnectionState =
  'connected' | 'installed_disconnected' | 'missing' | 'error' | 'unknown' | 'cannot_check';

export type ProviderHealthStanding =
  'connected' | 'signed_out' | 'cannot_check' | 'missing' | 'unknown';

export type ModelFamily =
  'claude' | 'gpt' | 'codex' | 'gemini' | 'composer' | 'cursor-auto' | 'other';

export type ModelCostTier = 'cheap' | 'mid' | 'expensive';

export const WEIGHT_CLASSES = ['light', 'standard', 'heavy'] as const;

export type WeightClass = (typeof WEIGHT_CLASSES)[number];

export type ModelPriceLevel = {
  readonly aboveInputTokens: number;
  readonly inputPerMtok: number;
  readonly outputPerMtok: number;
  readonly cachedInputPerMtok?: number;
};

export type ModelPriceChange = {
  readonly from: string;
  readonly inputPerMtok: number;
  readonly outputPerMtok: number;
  readonly cachedInputPerMtok?: number;
};

export type ModelPrice = {
  readonly inputPerMtok: number;
  readonly outputPerMtok: number;
  readonly cachedInputPerMtok?: number;
  readonly assumed?: true;
  readonly aboveLevel?: ModelPriceLevel;
  readonly changes?: ReadonlyArray<ModelPriceChange>;
};

export const EFFORT_LEVELS = ['minimal', 'low', 'medium', 'high', 'xhigh', 'max'] as const;

export type EffortLevel = (typeof EFFORT_LEVELS)[number];

export const isEffortLevel = (value: string): value is EffortLevel =>
  EFFORT_LEVELS.some((level) => level === value);

export type ModelTier = 'turn' | 'cheap';

export type ModelDescriptor = {
  readonly id: string;
  readonly tier: ModelTier;
  readonly contextWindow: number;
  readonly autoCompactWindow?: number;
  readonly family: ModelFamily;
  readonly subfamily: string | null;
  readonly label: string;
  readonly variantLabel: string;
  readonly costTier: ModelCostTier;
  readonly weight: number;
  readonly effort: ReadonlyArray<EffortLevel> | null;
  readonly thinkerOnly: boolean;
  readonly routingProfile: ModelRoutingProfile | null;
};

export type ProviderRegistryCapabilities = {
  readonly models: ReadonlyArray<ModelDescriptor>;
};

export type ProviderInfo = {
  readonly id: ProviderId;
  readonly binary: string;
  readonly capabilities: ProviderRegistryCapabilities;
  readonly connection: ProviderConnectionState;
  readonly version: string | null;
  readonly identity: string | null;
};
