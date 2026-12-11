import { PROVIDER_CAPABILITIES } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';

type RoutingPickerConstants = {
  readonly providers: ReadonlyArray<ProviderId>;
  readonly emptyModelKeys: ReadonlySet<string>;
  readonly providerChipGroupClassName: string;
  readonly providerGlyphsClassName: string;
  readonly modelListThreshold: number;
};

export const ROUTING_PICKER_CONSTANTS = {
  providers: Object.keys(PROVIDER_CAPABILITIES).filter(
    (id): id is ProviderId => id in PROVIDER_CAPABILITIES,
  ),
  emptyModelKeys: new Set<string>(),
  providerChipGroupClassName: 'flex items-center gap-1 bg-subtle px-3',
  modelListThreshold: 8,
  providerGlyphsClassName: 'flex min-w-0 flex-1 flex-wrap items-center gap-1',
} satisfies RoutingPickerConstants;
