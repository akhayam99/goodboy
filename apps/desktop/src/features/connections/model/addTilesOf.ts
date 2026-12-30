import {
  ACP_PRESETS,
  CUSTOM_PRESETS,
  checkCustomBaseUrl,
  isApiProvider,
  type AcpPreset,
  type CustomPreset,
} from '@goodboy/core/providers';
import type { AcpAgent, CustomProvider, ProviderId } from '@goodboy/types';
import { computerWord } from '../../../shared/platform/computerWord';

export type AddDomain = 'coding' | 'apis' | 'local' | 'other';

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
    };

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

type TilesParams = {
  readonly tiles: ReadonlyArray<AddTile>;
};

const byName = ({ tiles }: TilesParams): ReadonlyArray<AddTile> =>
  [...tiles].sort((a, b) => a.name.localeCompare(b.name, 'en'));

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
    hint: 'With their own app',
    tiles: byName({
      tiles: [
        ...providerTilesOf({ providers: setup, isKeyed: false }),
        ...ACP_PRESETS.filter((preset) => !isAcpAdded({ agents: acpAgents, preset })).map(
          (preset): AddTile => ({ kind: 'agent', key: preset.key, name: preset.name, preset }),
        ),
      ],
    }),
  },
  {
    domain: 'apis',
    label: 'Models with a key',
    hint: 'Billed per token',
    tiles: byName({
      tiles: [
        ...providerTilesOf({ providers: setup, isKeyed: true }),
        ...presetTilesOf({ customProviders, domain: 'api' }),
      ],
    }),
  },
  {
    domain: 'local',
    label: `Models on this ${computerWord()}`,
    hint: 'No key',
    tiles: byName({ tiles: presetTilesOf({ customProviders, domain: 'local' }) }),
  },
  {
    domain: 'other',
    label: 'Something else',
    hint: 'Your own address or command',
    tiles: [
      { kind: 'agent', key: 'acp-custom', name: 'Custom agent', preset: null },
      { kind: 'api', key: 'custom-api', name: 'Custom API', preset: null },
    ],
  },
];
