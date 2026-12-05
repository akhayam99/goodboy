import { readCustomCatalog, readCustomProviders } from './customCatalog';

export type CustomRun = {
  readonly providerId: string;
  readonly name: string;
  readonly baseUrl: string;
  readonly models: ReadonlyArray<{
    readonly id: string;
    readonly label: string;
    readonly inputPerMtok: number | null;
    readonly outputPerMtok: number | null;
  }>;
};

type Params = {
  readonly model: string;
};

export const customRunOf = ({ model }: Params): CustomRun | null => {
  const entry = readCustomCatalog().find(
    (candidate) => candidate.key === model || candidate.cliId === model,
  );
  if (entry === undefined) {
    return null;
  }
  const provider = readCustomProviders().find(
    (candidate) => candidate.id === entry.customProviderId,
  );
  if (provider === undefined) {
    return null;
  }
  return {
    providerId: provider.id,
    name: provider.name,
    baseUrl: provider.baseUrl,
    models: provider.models
      .filter((candidate) => candidate.isEnabled)
      .map(({ id, label, inputPerMtok, outputPerMtok }) => ({
        id,
        label,
        inputPerMtok,
        outputPerMtok,
      })),
  };
};
