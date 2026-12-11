import {
  ACP_PRESETS,
  CUSTOM_PRESETS,
  checkCustomBaseUrl,
  isApiProvider,
  type AcpPreset,
  type CustomPreset,
} from '@goodboy/core/providers';
import type { AcpAgent, CustomProvider, ProviderId } from '@goodboy/types';

export type AddDomain = 'coding' | 'apis' | 'cloud' | 'local';

export type AddTile =
  | {
      readonly kind: 'provider';
      readonly key: string;
      readonly name: string;
      readonly id: ProviderId;
    }
  | {
      readonly kind: 'agent';
      readonly key: string;
      readonly name: string;
      readonly preset: AcpPreset | null;
    }
  | {
      readonly kind: 'api';
      readonly key: string;
      readonly name: string;
      readonly preset: CustomPreset | null;
    }
  | { readonly kind: 'later'; readonly key: string; readonly name: string };

export type AddGroup = {
  readonly domain: AddDomain;
  readonly label: string;
  readonly hint: string;
  readonly tiles: ReadonlyArray<AddTile>;
};

type SetupProvider = {
  readonly id: ProviderId;
  readonly label: string;
};

export type AddTileParams = {
  readonly tile: AddTile;
};

type Params = {
  readonly setup: ReadonlyArray<SetupProvider>;
  readonly acpAgents: ReadonlyArray<AcpAgent>;
  readonly customProviders: ReadonlyArray<CustomProvider>;
};

type AcpParams = {
  readonly agents: ReadonlyArray<AcpAgent>;
  readonly preset: AcpPreset;
};

type CustomParams = {
  readonly providers: ReadonlyArray<CustomProvider>;
  readonly preset: CustomPreset;
};

type ProvidersParams = {
  readonly providers: ReadonlyArray<SetupProvider>;
  readonly isKeyed: boolean;
};

type PresetsParams = {
  readonly customProviders: ReadonlyArray<CustomProvider>;
  readonly domain: CustomPreset['domain'];
};

type BaseParams = {
  readonly value: string;
};

const LATER_NAMES = ['AWS Bedrock', 'Azure OpenAI', 'Vertex AI'];

const isAcpAdded = ({ agents, preset }: AcpParams): boolean =>
  agents.some(
    (agent) =>
      [agent.command, ...agent.args].join(' ') === `${preset.command} ${preset.argsText}`.trim(),
  );

const normalizedBaseOf = ({ value }: BaseParams): string => {
  const checked = checkCustomBaseUrl({ value });
  return checked.kind === 'ok' ? checked.url : value;
};

const isCustomAdded = ({ providers, preset }: CustomParams): boolean =>
  providers.some(
    (provider) =>
      normalizedBaseOf({ value: provider.baseUrl }) === normalizedBaseOf({ value: preset.baseUrl }),
  );

const providerTilesOf = ({ providers, isKeyed }: ProvidersParams): ReadonlyArray<AddTile> =>
  providers
    .filter((provider) => isApiProvider({ id: provider.id }) === isKeyed)
    .map((provider): AddTile => ({
      kind: 'provider',
      key: provider.id,
      name: provider.label,
      id: provider.id,
    }));

const presetTilesOf = ({ customProviders, domain }: PresetsParams): ReadonlyArray<AddTile> =>
  CUSTOM_PRESETS.filter(
    (preset) => preset.domain === domain && !isCustomAdded({ providers: customProviders, preset }),
  ).map((preset): AddTile => ({ kind: 'api', key: preset.key, name: preset.name, preset }));

export const addTilesOf = ({
  setup,
  acpAgents,
  customProviders,
}: Params): ReadonlyArray<AddGroup> => [
  {
    domain: 'coding',
    label: 'Coding agents',
    hint: 'CLI or ACP',
    tiles: [
      ...providerTilesOf({ providers: setup, isKeyed: false }),
      ...ACP_PRESETS.filter((preset) => !isAcpAdded({ agents: acpAgents, preset })).map(
        (preset): AddTile => ({ kind: 'agent', key: preset.key, name: preset.name, preset }),
      ),
      { kind: 'agent', key: 'acp-custom', name: 'Custom agent', preset: null },
    ],
  },
  {
    domain: 'apis',
    label: 'Model APIs',
    hint: 'OpenAI-compatible, key only',
    tiles: [
      ...providerTilesOf({ providers: setup, isKeyed: true }),
      ...presetTilesOf({ customProviders, domain: 'api' }),
      { kind: 'api', key: 'custom-api', name: 'Custom API', preset: null },
    ],
  },
  {
    domain: 'cloud',
    label: 'Cloud platforms',
    hint: 'Own adapter, later',
    tiles: LATER_NAMES.map((name): AddTile => ({ kind: 'later', key: name, name })),
  },
  {
    domain: 'local',
    label: 'Local models',
    hint: 'On this Mac, no key',
    tiles: presetTilesOf({ customProviders, domain: 'local' }),
  },
];
