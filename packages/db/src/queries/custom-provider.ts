import {
  brandId,
  type CustomProvider,
  type CustomProviderId,
  type CustomProviderModel,
  type IsoDateTime,
} from '@goodboy/types';
import type { Database } from '../client';

type ProviderRow = {
  id: string;
  name: string;
  base_url: string;
  created_at: number;
};

type ModelRow = {
  provider_id: string;
  model_id: string;
  label: string;
  is_enabled: number;
  input_per_mtok: number | null;
  output_per_mtok: number | null;
};

type ToModelParams = {
  readonly row: ModelRow;
};

const toModel = ({ row }: ToModelParams): CustomProviderModel => ({
  id: row.model_id,
  label: row.label,
  isEnabled: row.is_enabled === 1,
  inputPerMtok: row.input_per_mtok,
  outputPerMtok: row.output_per_mtok,
});

type ToProviderParams = {
  readonly row: ProviderRow;
  readonly models: ReadonlyArray<CustomProviderModel>;
};

const toProvider = ({ row, models }: ToProviderParams): CustomProvider => ({
  id: brandId<CustomProviderId>({ value: row.id }),
  name: row.name,
  baseUrl: row.base_url,
  createdAt: brandId<IsoDateTime>({ value: new Date(row.created_at).toISOString() }),
  models,
});

type DbParams = {
  readonly db: Database;
};

type ProviderParams = DbParams & {
  readonly provider: CustomProvider;
};

type ProviderIdParams = DbParams & {
  readonly id: CustomProviderId;
};

export const listCustomProviders = async ({
  db,
}: DbParams): Promise<ReadonlyArray<CustomProvider>> => {
  const providers = await db.select<ProviderRow>(
    'SELECT * FROM custom_providers ORDER BY created_at ASC, id ASC',
  );
  const models = await db.select<ModelRow>(
    'SELECT * FROM custom_provider_models ORDER BY position ASC',
  );
  return providers.map((row) =>
    toProvider({
      row,
      models: models.filter((model) => model.provider_id === row.id).map((row) => toModel({ row })),
    }),
  );
};

const insertModels = async ({ db, provider }: ProviderParams): Promise<void> => {
  const now = Date.now();
  for (const [position, model] of provider.models.entries()) {
    await db.execute(
      `INSERT INTO custom_provider_models
         (id, provider_id, model_id, label, is_enabled, input_per_mtok, output_per_mtok, position,
          created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        crypto.randomUUID(),
        provider.id,
        model.id,
        model.label,
        model.isEnabled ? 1 : 0,
        model.inputPerMtok,
        model.outputPerMtok,
        position,
        now,
        now,
      ],
    );
  }
};

export const insertCustomProvider = async ({ db, provider }: ProviderParams): Promise<void> => {
  await db.execute(
    `INSERT INTO custom_providers (id, name, base_url, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?)`,
    [
      provider.id,
      provider.name,
      provider.baseUrl,
      Date.parse(provider.createdAt),
      Date.parse(provider.createdAt),
    ],
  );
  await insertModels({ db, provider });
};

export const replaceCustomProviderModels = async ({
  db,
  provider,
}: ProviderParams): Promise<void> => {
  await db.execute('DELETE FROM custom_provider_models WHERE provider_id = ?', [provider.id]);
  await insertModels({ db, provider });
};

export const deleteCustomProvider = async ({ db, id }: ProviderIdParams): Promise<void> => {
  await db.execute('DELETE FROM custom_provider_models WHERE provider_id = ?', [id]);
  await db.execute('DELETE FROM custom_providers WHERE id = ?', [id]);
};
