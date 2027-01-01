import type {
  EffortLevel,
  ModelCostTier,
  ModelFamily,
  ModelPrice,
  ModelTier,
  ProviderId,
} from './provider-registry';

export type ModelKey = string;

export type ModelPresentation = {
  readonly family: ModelFamily;
  readonly group: string;
  readonly version: string;
  readonly checkpoint?: string;
  readonly order: number;
  readonly costTier: ModelCostTier;
};

export type BaseModel = {
  readonly key: ModelKey;
  readonly label: string;
  readonly tier: ModelTier;
  readonly contextWindow: number;
  readonly autoCompactWindow?: number;
  readonly presentation: ModelPresentation;
  readonly minCliVersion?: string;
  readonly legacy?: true;
  readonly isRuntime?: true;
  readonly defaultTurn?: true;
};

export type AnthropicModel = BaseModel & {
  readonly provider: 'anthropic';
  readonly cliId: string;
  readonly efforts: ReadonlyArray<EffortLevel>;
  readonly defaultEffort: EffortLevel;
};

export type CodexVariant = {
  readonly id: string;
  readonly label: string;
  readonly cliId: string;
};

export type CodexModel = BaseModel & {
  readonly provider: 'codex';
  readonly variants: ReadonlyArray<CodexVariant>;
  readonly efforts: ReadonlyArray<EffortLevel>;
  readonly defaultEffort: EffortLevel;
};

export type CursorCombo = {
  readonly effort: EffortLevel | null;
  readonly thinking: boolean;
  readonly fast: boolean;
  readonly slug: string;
  readonly maxMode: boolean;
};

export type CursorModel = BaseModel & {
  readonly provider: 'cursor';
  readonly combos: ReadonlyArray<CursorCombo>;
};

export type GeminiModel = BaseModel & {
  readonly provider: 'gemini';
  readonly cliId: string;
  readonly efforts: ReadonlyArray<EffortLevel>;
  readonly defaultEffort: EffortLevel;
};

type CopilotModel = BaseModel & {
  readonly provider: 'copilot';
  readonly cliId: string;
  readonly efforts: ReadonlyArray<EffortLevel>;
  readonly defaultEffort: EffortLevel;
};

export type OpencodeModel = BaseModel & {
  readonly provider: 'opencode';
  readonly cliId: string;
  readonly efforts: ReadonlyArray<EffortLevel>;
  readonly defaultEffort: EffortLevel;
};

export type OpenRouterModel = BaseModel & {
  readonly provider: 'openrouter';
  readonly cliId: string;
  readonly efforts: ReadonlyArray<EffortLevel>;
  readonly defaultEffort: EffortLevel;
};

export type MoonshotModel = BaseModel & {
  readonly provider: 'moonshot';
  readonly cliId: string;
  readonly efforts: ReadonlyArray<EffortLevel>;
  readonly defaultEffort: EffortLevel;
};

export type CustomModel = BaseModel & {
  readonly provider: 'custom';
  readonly cliId: string;
  readonly efforts: ReadonlyArray<EffortLevel>;
  readonly defaultEffort: EffortLevel;
  readonly customProviderId: string;
  readonly customProviderTitle: string;
  readonly price: ModelPrice | null;
};

export type AcpModel = BaseModel & {
  readonly provider: 'acp';
  readonly cliId: string;
  readonly efforts: ReadonlyArray<EffortLevel>;
  readonly defaultEffort: EffortLevel;
  readonly acpAgentId: string;
};

export type CatalogModel =
  | AnthropicModel
  | CodexModel
  | CursorModel
  | GeminiModel
  | CopilotModel
  | OpencodeModel
  | OpenRouterModel
  | MoonshotModel
  | CustomModel
  | AcpModel;

export type ModelSelection = {
  readonly key: ModelKey;
  readonly effort?: EffortLevel;
  readonly variant?: string;
  readonly toggles?: {
    readonly thinking?: boolean;
    readonly fast?: boolean;
  };
};

export type EffortAxisLevel = {
  readonly level: EffortLevel;
  readonly available: boolean;
};

export type EffortAxis = {
  readonly label: string;
  readonly levels: ReadonlyArray<EffortAxisLevel>;
};

export type VariantAxisOption = {
  readonly id: string;
  readonly label: string;
};

export type VariantAxis = {
  readonly label: string;
  readonly options: ReadonlyArray<VariantAxisOption>;
  readonly activeId: string | null;
};

export type ModelAxisOption = {
  readonly id: string;
  readonly label: string;
  readonly detail?: string;
  readonly modelKey: ModelKey;
};

type ModelAxis = {
  readonly label: string;
  readonly options: ReadonlyArray<ModelAxisOption>;
  readonly activeId: string | null;
};

export type ToggleAxis = {
  readonly id: 'thinking' | 'fast';
  readonly label: string;
  readonly active: boolean;
  readonly canToggle: boolean;
};

export type ModelAxes = {
  readonly model: ModelAxis;
  readonly version: ModelAxis | null;
  readonly checkpoint: ModelAxis | null;
  readonly effort: EffortAxis | null;
  readonly variant: VariantAxis | null;
  readonly toggles: ReadonlyArray<ToggleAxis>;
  readonly requiresMaxMode: boolean;
};

export type ResolvedModelArgs = {
  readonly args: ReadonlyArray<string>;
  readonly maxMode?: true;
  readonly clamped?: {
    readonly requested: EffortLevel;
    readonly applied: EffortLevel;
  };
};

export type ModelRemapRecord = {
  readonly sourceProvider: ProviderId;
  readonly targetProvider: ProviderId;
  readonly sourceKey: ModelKey;
  readonly targetKey: ModelKey;
  readonly reason: 'same-key' | 'tier-default';
  readonly clamped?: {
    readonly requested: EffortLevel;
    readonly applied: EffortLevel;
  };
};

export type RemappedModelSelection = {
  readonly selection: ModelSelection;
  readonly record: ModelRemapRecord;
};

export type StoredModelSelection = {
  readonly selection: ModelSelection;
  readonly report:
    | { readonly kind: 'legacy'; readonly id: string }
    | { readonly kind: 'unknown'; readonly id: string }
    | null;
};

export type ModelCatalogs = Readonly<Record<ProviderId, ReadonlyArray<CatalogModel>>>;
