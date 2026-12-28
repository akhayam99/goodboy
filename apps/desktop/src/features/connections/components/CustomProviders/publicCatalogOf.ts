import { checkCustomBaseUrl, type CustomPreset, type PublicCatalog } from '@goodboy/core/providers';

type Params = {
  readonly preset: CustomPreset | null;
  readonly baseUrl: string;
};

export const publicCatalogOf = ({ preset, baseUrl }: Params): PublicCatalog | null => {
  if (preset === null) {
    return null;
  }
  const checked = checkCustomBaseUrl({ value: baseUrl });
  if (checked.kind === 'invalid' || checked.url !== preset.baseUrl) {
    return null;
  }
  return preset.publicCatalog ?? null;
};
