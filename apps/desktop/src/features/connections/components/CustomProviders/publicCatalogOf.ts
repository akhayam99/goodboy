import { CUSTOM_PRESETS, checkCustomBaseUrl, type PublicCatalog } from '@goodboy/core/providers';

type Params = {
  readonly baseUrl: string;
};

export const publicCatalogOf = ({ baseUrl }: Params): PublicCatalog | null => {
  const checked = checkCustomBaseUrl({ value: baseUrl });
  if (checked.kind === 'invalid') {
    return null;
  }
  return CUSTOM_PRESETS.find((preset) => preset.baseUrl === checked.url)?.publicCatalog ?? null;
};
