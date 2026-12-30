import type { PublicCatalog } from '@goodboy/core/providers';
import { invokeCommand } from '../../../../shared/lib/invokeCommand';

export type CustomProbeList = {
  readonly kind: 'ok';
  readonly host: string;
  readonly models: ReadonlyArray<{ readonly id: string }>;
  readonly total: number;
  readonly isKeyChecked: boolean;
};

export type CustomProbeResult =
  | CustomProbeList
  | { readonly kind: 'tooLarge'; readonly host: string; readonly limitMb: number }
  | { readonly kind: 'refused'; readonly host: string; readonly status: number }
  | { readonly kind: 'unreachable'; readonly host: string }
  | { readonly kind: 'badAnswer'; readonly host: string }
  | { readonly kind: 'invalidUrl'; readonly reason: string };

type Params = {
  readonly baseUrl: string;
  readonly apiKey: string;
  readonly catalog: PublicCatalog | null;
};

export const probeCustomProvider = ({
  baseUrl,
  apiKey,
  catalog,
}: Params): Promise<CustomProbeResult> =>
  invokeCommand<CustomProbeResult>('custom_provider_probe', {
    baseUrl,
    apiKey: apiKey.trim(),
    keyPath: catalog?.keyPath,
    modelsPath: catalog?.modelsPath,
  });
